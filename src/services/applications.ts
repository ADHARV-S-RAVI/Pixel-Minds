import type { Database } from '../types/database';
import { supabase } from '../lib/supabase';
import { sendRegistrationConfirmationEmail } from './emailService';

export interface UserApplication {
  id: string;
  userId: string;
  opportunityId: string;
  opportunityTitle: string;
  organizer: string;
  category: string;
  mode: string;
  deadline: string;
  officialUrl: string;
  appliedAt: number;
  status: 'pending_confirmation' | 'confirmed';
  confirmedAt?: number;
  rewardClaimed: boolean;
  pixelsRewarded?: number;
}

const STORAGE_KEY_PREFIX = 'pm_user_applications_';

const userAppsTable = () => supabase.from('user_applications');

const parseEpochMs = (val: any, fallback?: any): number => {
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (val !== null && val !== undefined) {
    const num = Number(val);
    if (!isNaN(num) && num > 0) return num;
    const dateParsed = new Date(val).getTime();
    if (!isNaN(dateParsed)) return dateParsed;
  }
  if (fallback !== null && fallback !== undefined) {
    const fallbackNum = Number(fallback);
    if (!isNaN(fallbackNum) && fallbackNum > 0) return fallbackNum;
    const fallbackDate = new Date(fallback).getTime();
    if (!isNaN(fallbackDate)) return fallbackDate;
  }
  return Date.now();
};

const getLocalStorageApplications = (userId: string): UserApplication[] => {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`);
    const rows = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows) ? rows.filter(row => row?.userId === userId) : [];
  } catch {
    return [];
  }
};

const saveLocalStorageApplications = (userId: string, apps: UserApplication[]) => {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${userId}`, JSON.stringify(apps));
  } catch (err) {
    console.warn('Failed to save applications to localStorage:', err);
  }
};

function fromRow(row: Database['public']['Tables']['user_applications']['Row']): UserApplication {
  return {
    id: String(row.id), userId: row.user_id, opportunityId: String(row.opportunity_id),
    opportunityTitle: row.opportunity_title, organizer: row.opportunity_organizer || '',
    category: row.opportunity_category || 'Opportunity', mode: row.mode || '',
    deadline: row.deadline || '', officialUrl: row.official_url || '',
    appliedAt: parseEpochMs(row.applied_at, row.created_at), status: row.status,
    confirmedAt: row.confirmed_at ? parseEpochMs(row.confirmed_at) : undefined,
    rewardClaimed: Boolean(row.reward_claimed), pixelsRewarded: row.pixels_rewarded ?? 0
  };
}

function cache(app: UserApplication) {
  const rest = getLocalStorageApplications(app.userId).filter(a => a.opportunityId !== app.opportunityId);
  saveLocalStorageApplications(app.userId, [app, ...rest]);
  return app;
}

export async function getUserApplications(userId: string): Promise<UserApplication[]> {
  const { data, error } = await userAppsTable().select('*').eq('user_id', userId)
    .order('applied_at', { ascending: false });
  if (error) return getLocalStorageApplications(userId);
  const apps = data.map(fromRow);
  saveLocalStorageApplications(userId, apps);
  return apps;
}

export async function getApplication(userId: string, opportunityId: string): Promise<UserApplication | undefined> {
  const { data, error } = await userAppsTable().select('*')
    .eq('user_id', userId).eq('opportunity_id', opportunityId).maybeSingle();
  if (error) throw error;
  return data ? fromRow(data) : undefined;
}

type ApplyDetails = { id: string; title: string; organizer?: string; category?: string;
  mode?: string; deadline?: string; officialUrl?: string };

export async function recordOpportunityApplication(userId: string, opp: ApplyDetails) {
  // Never overwrite the server start time on repeated clicks or concurrent inserts.
  const base = { user_id: userId, opportunity_id: opp.id, opportunity_title: opp.title,
    applied_at: Date.now(), status: 'pending_confirmation' as const };
  let result = await userAppsTable().insert({
    ...base, opportunity_organizer: opp.organizer, opportunity_category: opp.category,
    official_url: opp.officialUrl, mode: opp.mode, deadline: opp.deadline
  }).select().single();
  // Earlier installations only have the core columns.
  if (result.error && ['PGRST204', '42703'].includes(result.error.code)) {
    result = await userAppsTable().insert(base).select().single();
  }
  if (result.error?.code === '23505') {
    const existing = await getApplication(userId, opp.id);
    if (existing) return cache(existing);
  }
  if (result.error || !result.data) throw result.error || new Error('Application not recorded');
  return cache(fromRow(result.data));
}

export async function confirmOpportunityRegistration(
  app: UserApplication, userEmail?: string, userName?: string
): Promise<{ success: boolean; message: string; remainingSeconds?: number }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const currentAuthUser = sessionData.session?.user;
  if (currentAuthUser?.id !== app.userId) throw new Error('Please sign in again to confirm.');
  const { data: confirmData, error } = await supabase.rpc('confirm_opportunity_registration', {
    p_opportunity_id: app.opportunityId
  });
  if (error) throw error;
  if (confirmData?.success !== true) {
    return { success: false, message: confirmData?.error || 'Could not confirm. Please try again.',
      remainingSeconds: confirmData?.remaining_seconds };
  }
  cache({ ...app, status: 'confirmed', confirmedAt: parseEpochMs(confirmData.confirmed_at) });

  // Send an email only for the first successful confirmation.
  const recipient = userEmail || currentAuthUser?.email;
  if (!confirmData.already_confirmed && recipient && recipient.includes('@')) {
    sendRegistrationConfirmationEmail({
      recipientEmail: recipient,
      recipientName: userName || currentAuthUser?.user_metadata?.full_name || currentAuthUser?.user_metadata?.name,
      opportunityTitle: app.opportunityTitle,
      opportunityId: app.opportunityId,
      organizer: app.organizer,
      category: app.category,
      mode: app.mode,
      deadline: app.deadline,
      officialUrl: app.officialUrl
    }).then((res) => {
      if (res.success) {
        console.log('[applications] Registration confirmation email dispatched successfully.');
      } else {
        console.warn('[applications] Registration confirmation email dispatch note:', res.error);
      }
    }).catch((emailErr) => {
      console.warn('[applications] Email confirmation dispatch error:', emailErr);
    });
  }

  return {
    success: true,
    message: 'Registration confirmed.'
  };
}

