import { useState } from 'react';
import { Trash2, X } from './Icons';
import { dismissNotifications } from '../services/notifications';
import { useApp } from '../store';
import type { AppNotification } from '../types';

interface Props {
  userId: string;
  items: AppNotification[];
  dark?: boolean;
}

export function InboxActions({ userId, items, dark }: Props) {
  const [scope, setScope] = useState<'read' | 'all'>();
  const [busy, setBusy] = useState(false);
  const { say } = useApp();
  if (!items.length) return null;

  const clear = async () => {
    if (!scope || busy) return;
    setBusy(true);
    try {
      await dismissNotifications(userId, scope);
      setScope(undefined);
    } catch {
      say('Could not clear notifications. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const action = 'inline-flex items-center justify-center gap-1.5 min-h-10 px-3 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60';
  const danger = dark ? 'text-rose-300 hover:bg-white/10' : 'text-rose-700 dark:text-rose-300 hover:bg-rose-500/10';
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Clear notifications">
      {scope ? <>
        <span className="text-xs font-medium" role="status">
          {scope === 'all' ? 'Clear all, including unread?' : 'Clear read notifications?'}
        </span>
        <button type="button" className={action} disabled={busy} onClick={() => setScope(undefined)}>Cancel</button>
        <button type="button" className={action + ' bg-rose-600 text-white'} disabled={busy} onClick={clear}>
          {busy ? 'Clearing…' : 'Confirm'}
        </button>
      </> : <>
        {items.some(item => item.isRead) && (
          <button type="button" className={action} onClick={() => setScope('read')}>Clear read</button>
        )}
        <button type="button" className={action + ' ' + danger} onClick={() => setScope('all')}>
          <Trash2 size={14} /> Clear all
        </button>
      </>}
    </div>
  );
}

export function DismissButton({ userId, item, dark }: Omit<Props, 'items'> & { item: AppNotification }) {
  const { say } = useApp();
  return (
    <button type="button" aria-label={`Dismiss ${item.title}`} title="Dismiss notification"
      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
      onClick={async e => {
        e.stopPropagation();
        try {
          await dismissNotifications(userId, 'one', item.id);
        } catch {
          say('Could not dismiss notification. Please try again.');
        }
      }}>
      {dark ? <X size={16} /> : <Trash2 size={16} />}
    </button>
  );
}
