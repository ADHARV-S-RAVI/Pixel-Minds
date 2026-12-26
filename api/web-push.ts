import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { sendNotification } from 'web-push';

type Device = {
  device_id: string;
  endpoint: string;
  p256dh: string;
  auth_key: string;
  title: string;
  message: string;
};

// Never send a server request to an arbitrary subscription URL.
export function isPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return false;
    return url.hostname === 'fcm.googleapis.com' ||
      url.hostname === 'updates.push.services.mozilla.com' ||
      url.hostname === 'push.services.mozilla.com' ||
      url.hostname === 'web.push.apple.com' ||
      url.hostname.endsWith('.notify.windows.com');
  } catch {
    return false;
  }
}

type Request = { method?: string; headers: Record<string, string | string[] | undefined>;
  body?: { type?: string; schema?: string; table?: string; record?: { id?: string } } };
type Response = { status(code: number): { json(body: object): void }; setHeader(name: string, value: string): void };

export default async function handler(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: subject, PUSH_WEBHOOK_SECRET: secret } = process.env;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key || !publicKey || !privateKey || !subject || !secret || secret.length < 32) {
    return res.status(503).json({ error: 'Push is not configured' });
  }
  if (req.method === 'GET') return res.status(200).json({ publicKey });
  if (req.method !== 'POST') return res.status(405).json({});
  const header = req.headers['x-push-secret'];
  if (typeof header !== 'string' || Buffer.byteLength(header) !== Buffer.byteLength(secret)
    || !timingSafeEqual(Buffer.from(header), Buffer.from(secret))) return res.status(401).json({});

  const event = req.body;
  const id = event?.record?.id;
  if (event?.type !== 'INSERT' || event.schema !== 'public' || event.table !== 'user_notifications' ||
      typeof id !== 'string' || !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) {
    return res.status(400).json({});
  }
  // Trust only the delivery ID. Look up both the content and recipient on the server.
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.rpc('web_push_delivery', { p_delivery_id: id });
  if (error) return res.status(502).json({ error: 'Delivery lookup failed' });

  const results = await Promise.allSettled((data as Device[]).map(async device => {
    if (!isPushEndpoint(device.endpoint)) throw new Error('Unsupported push service');
    const payload = JSON.stringify({
      id, title: device.title.slice(0, 100), body: device.message.slice(0, 240)
    });
    try {
      await sendNotification({
        endpoint: device.endpoint, keys: { auth: device.auth_key, p256dh: device.p256dh }
      }, payload, { urgency: 'high', TTL: 900, timeout: 6000, vapidDetails: { subject, publicKey, privateKey } });
      return 'accepted';
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status !== 404 && status !== 410) throw err;
      const { error } = await db.from('web_push_devices').delete().eq('id', device.device_id);
      if (error) throw error;
      return 'expired';
    }
  }));
  // Log aggregate outcomes only. Never log endpoints, keys or notification contents.
  const errors = results.flatMap(result => result.status === 'rejected'
    ? [Number(result.reason?.statusCode) || 'sender'] : []);
  const expired = results.filter(result => result.status === 'fulfilled' && result.value === 'expired').length;
  const summary = {
    eligible: results.length, accepted: results.length - expired - errors.length,
    expired, failed: errors.length
  };
  if (errors.length) console.warn('Push dispatch failed', { ...summary, errors });
  return res.status(errors.length ? 502 : 200).json(summary);
}
