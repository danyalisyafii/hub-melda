// Melda Hub — Edge Function "undangan-bayar": pembayaran undangan online akun perorangan lewat Midtrans Snap.
// Pasang di Supabase Hub > Edge Functions dengan nama undangan-bayar, dan MATIKAN "Verify JWT"
// (Midtrans tidak punya login Supabase; pemeriksaan pengguna dilakukan di dalam fungsi ini).
// Secrets: MIDTRANS_SERVER_KEY, dan MIDTRANS_PRODUCTION = true untuk pembayaran sungguhan (selain itu: sandbox).
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) ?? "";
const pick = (dict: string, old: string) => { try { return JSON.parse(env(dict)).default || env(old); } catch { return env(old); } };
const URL_ = env("SUPABASE_URL"), PUB = pick("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), SECRET = pick("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
const KEY = env("MIDTRANS_SERVER_KEY"), PROD = env("MIDTRANS_PRODUCTION") === "true";
const SNAP = PROD ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com", API = PROD ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
const HUB = "https://hub.meldasolutions.com";
const cors = { "Access-Control-Allow-Origin": HUB, "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const auth = { Authorization: "Basic " + btoa(KEY + ":"), "Content-Type": "application/json", Accept: "application/json" };
const admin = () => createClient(URL_, SECRET, { auth: { persistSession: false } });

// Status selalu ditanyakan langsung ke Midtrans; isi notifikasi tidak dipercaya begitu saja.
async function sync(order: string) {
  const r = await fetch(`${API}/v2/${encodeURIComponent(order)}/status`, { headers: auth });
  const s = await r.json();
  if (String(s.status_code) === "404") return "menunggu";          // cara bayar belum dipilih
  if (s.order_id !== order) throw new Error("status Midtrans tidak terbaca: " + s.status_code);
  const t = s.transaction_status;
  const status = t === "settlement" || (t === "capture" && s.fraud_status === "accept") ? "lunas"
    : ["deny", "cancel", "expire", "failure"].includes(t) ? "gagal" : "menunggu";
  const { data, error } = await admin().rpc("inv_pay_settle", { p_order: order, p_status: status, p_amount: Number(s.gross_amount) });
  if (error) throw new Error(error.message);
  return data as string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Metode tidak dikenal." }, 405);
  try {
    if (!KEY) throw new Error("MIDTRANS_SERVER_KEY belum diisi");
    const b = await req.json().catch(() => ({}));

    // 1) Notifikasi dari Midtrans
    if (!b.action) {
      const order = String(b.order_id ?? "");
      if (!order.startsWith("UND-")) return json({ ok: true });       // bukan pesanan undangan (termasuk tombol tes di dashboard)
      const raw = new TextEncoder().encode(order + b.status_code + b.gross_amount + KEY);
      const sig = [...new Uint8Array(await crypto.subtle.digest("SHA-512", raw))].map((x) => x.toString(16).padStart(2, "0")).join("");
      if (sig !== b.signature_key) return json({ error: "Tanda tangan salah." }, 403);
      await sync(order);
      return json({ ok: true });
    }

    // 2) Dari Melda Hub, atas nama pengguna yang login (izin diperiksa database)
    const user = createClient(URL_, PUB, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
    if (b.action === "cek") {
      const { data, error } = await user.rpc("inv_open", { p_event_id: b.event_id });
      if (error) return json({ error: "Tidak diizinkan." }, 403);
      return json({ status: data.locked ? (data.order_id ? await sync(data.order_id) : "belum") : "lunas" });
    }
    if (b.action === "bayar") {
      const { data: o, error } = await user.rpc("inv_pay_start", { p_event_id: b.event_id });
      if (error) return json({ error: "Tidak diizinkan." }, 403);
      if (o.paid || o.pay_url) return json(o);
      const r = await fetch(`${SNAP}/snap/v1/transactions`, {
        method: "POST", headers: { ...auth, "X-Override-Notification": `${URL_}/functions/v1/undangan-bayar` },
        body: JSON.stringify({
          transaction_details: { order_id: o.order_id, gross_amount: o.amount },
          item_details: [{ id: "undangan-360", price: o.amount, quantity: 1, name: "Undangan online 360 hari" }],
          callbacks: { finish: HUB + "/" }, expiry: { unit: "hour", duration: 24 },
        }),
      });
      const s = await r.json();
      if (!s.redirect_url) throw new Error("Midtrans menolak: " + JSON.stringify(s.error_messages ?? r.status));
      const link = await admin().rpc("inv_pay_link", { p_order: o.order_id, p_url: s.redirect_url });
      if (link.error) throw new Error(link.error.message);
      return json({ order_id: o.order_id, pay_url: s.redirect_url });
    }
    return json({ error: "Permintaan tidak dikenal." }, 400);
  } catch (e) {
    console.error(e);          // rincian hanya di log Supabase
    return json({ error: "Pembayaran sedang bermasalah. Coba lagi sebentar lagi." }, 500);
  }
});
