import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { resumePush } from '../services/webPush';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';
import { getUserNotifications, markAllNotificationsAsRead, markNotificationAsRead } from '../services/notifications';
import type { AppNotification } from '../types';

interface InboxState {
  owner?: string;
  notifications: AppNotification[];
  fetchError?: string;
}

const Inbox = createContext<InboxState>({ notifications: [] });
export const fetchNotifications = () => window.dispatchEvent(new Event('pm:notification-update'));

export function useInbox() {
  const { user } = useAuth();
  const inbox = useContext(Inbox);

  async function markRead(item?: AppNotification) {
    if (!user || item?.isRead) return;
    if (!item || item.notificationId === 'welcome') {
      localStorage.setItem(`pm_notif_read_welcome_${user.uid}`, 'true');
    }
    if (!item) await markAllNotificationsAsRead(user.uid);
    else if (item.notificationId === 'welcome') fetchNotifications();
    else await markNotificationAsRead(item.id);
  }

  return { ...inbox, loading: !!user && inbox.owner !== user.uid, markRead };
}

// One subscription and one request stream serve both the bell and the inbox.
// Bulk updates emit one realtime event per row, so coalesce them before fetching.
export function InboxProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const createdAt = user?.created_at;
  const [state, setState] = useState<InboxState>({ notifications: [] });
  useEffect(() => {
    if (!uid) return;
    // A new sign-in can replace the session associated with an existing subscription.
    void resumePush().catch(() => { /* Device settings can retry on demand. */ });
    let revision = 0;
    let timer: number;
    async function refresh(owner: string, request: number) {
      try {
        const notifications = await getUserNotifications(owner);
        if (request !== revision) return;
        const created = createdAt ? new Date(createdAt).getTime() : 0;
        if (!notifications.length && Date.now() - created < 300000 &&
            localStorage.getItem(`pm_notif_read_welcome_${owner}`) !== 'true') {
          notifications.push({
            id: `welcome_${owner}`, notificationId: 'welcome', title: 'Welcome to Pixel Minds!',
            message: 'Explore hackathons, earn Pixels, and climb the global builder leaderboard.',
            type: 'pixel', link: '/opportunities', isRead: false, readAt: null, createdAt: created
          });
        }
        setState({ owner, notifications });
      } catch {
        if (request === revision) setState(prev => ({
          owner, notifications: prev.owner === owner ? prev.notifications : [],
          fetchError: 'Could not refresh notifications.'
        }));
      }
    }
    const schedule = () => {
      clearTimeout(timer);
      const request = ++revision;
      timer = window.setTimeout(() => void refresh(uid, request), 100);
    };
    schedule();
    let channel: ReturnType<typeof supabase.channel> | undefined;
    try {
      channel = supabase.channel('inbox-' + uid)
        .on('postgres_changes', {
          event: '*', schema: 'public', table: 'user_notifications', filter: 'user_id=eq.' + uid
        }, schedule).subscribe();
    } catch {
      // Continue with polling if this browser cannot open a realtime connection.
    }
    const whenVisible = () => { if (document.visibilityState === 'visible') schedule(); };
    const interval = window.setInterval(whenVisible, 30000);
    window.addEventListener('focus', schedule);
    window.addEventListener('pm:notification-update', schedule);
    window.addEventListener('pm:new-notification', schedule);
    document.addEventListener('visibilitychange', whenVisible);
    return () => {
      revision++;
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener('focus', schedule);
      window.removeEventListener('pm:notification-update', schedule);
      window.removeEventListener('pm:new-notification', schedule);
      document.removeEventListener('visibilitychange', whenVisible);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [uid, createdAt]);

  return <Inbox.Provider value={state.owner === uid ? state : { notifications: [] }}>{children}</Inbox.Provider>;
}
