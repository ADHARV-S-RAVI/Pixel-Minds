const RECENT_ACCOUNT_WINDOW_MS = 24 * 60 * 60 * 1000;

/** True only shortly after Supabase created this account; used for missing-profile recovery. */
export const isRecentlyCreatedAccount = (
  user: { created_at?: string } | null | undefined,
  now = Date.now()
): boolean => {
  const createdAt = Date.parse(user?.created_at || '');
  const age = now - createdAt;
  return Number.isFinite(createdAt) && age >= 0 && age <= RECENT_ACCOUNT_WINDOW_MS;
};

