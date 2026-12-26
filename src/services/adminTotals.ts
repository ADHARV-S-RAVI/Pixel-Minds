import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

type Client = SupabaseClient<Database>;
type Totals = Database['public']['Functions']['admin_pixel_totals']['Returns'];

async function countProfiles(client: Client) {
  const { count, error } = await client.from('profiles').select('id', { count: 'exact', head: true });
  if (error) throw error;
  if (count === null) throw new Error('Profile count missing');
  return count;
}

async function readLedger(client: Client) {
  const totals = { issued: 0, spent: 0, deducted: 0 };
  let cursor: string | undefined;
  let remaining: number | undefined;
  // The admin history preview is capped at 500. Page independently and check
  // the expected count so a lower server row limit never truncates totals.
  do {
    let query = client.from('pixel_transactions')
      .select('id,amount,type,action', cursor ? {} : { count: 'exact' })
      .order('id').limit(1000);
    if (cursor) query = query.gt('id', cursor);
    const { data, count, error } = await query;
    if (error) throw error;
    if (remaining === undefined) {
      if (count === null) throw new Error('Ledger count missing');
      remaining = count;
    }
    for (const tx of data) {
      if (tx.amount > 0) totals.issued += tx.amount;
      else if (tx.type === 'spend' && tx.action !== 'referral_reversal' && !tx.action.startsWith('Admin Deduction')) {
        totals.spent -= tx.amount;
      } else totals.deducted -= tx.amount;
    }
    remaining -= data.length;
    if (remaining < 0 || (remaining && !data.length)) throw new Error('Ledger changed during read');
    cursor = data.at(-1)?.id;
  } while (remaining > 0);
  return totals;
}

export async function readAdminTotals(client: Client): Promise<Partial<Totals>> {
  const { data, error, status } = await client.rpc('admin_pixel_totals', {});
  if (!error && data) return data;
  // Older databases may not yet have the aggregate. Never retry denied access.
  if (status === 401 || status === 403 || error?.code === '42501') throw error;
  const admin = await client.rpc('is_admin', {});
  if (admin.error || !admin.data) throw admin.error ?? new Error('Admin access required');

  const [users, ledger] = await Promise.allSettled([countProfiles(client), readLedger(client)]);
  if (users.status === 'rejected') console.warn('Profile count unavailable', users.reason);
  if (ledger.status === 'rejected') console.warn('Ledger totals unavailable', ledger.reason);
  return {
    users: users.status === 'fulfilled' ? users.value : undefined,
    ...(ledger.status === 'fulfilled' ? ledger.value : {})
  };
}
