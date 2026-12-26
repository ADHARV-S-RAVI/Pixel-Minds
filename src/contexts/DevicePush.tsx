import { useEffect, useRef, useState, type ReactNode } from 'react';
import { connectPush, disablePush, supportsPush } from '../services/webPush';
import { useAuth } from './AuthContext';

import { DevicePush, type Action, type Status } from './useDevicePush';

// Keep registration alive across route changes, including closing the prompt.
// Permission events and the return from the native dialog can happen together.
export function DevicePushProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<{ owner?: string; status: Status }>({ status: 'checking' });
  const change = useRef<(action: Action) => void>(() => {});

  useEffect(() => {
    if (!uid || !supportsPush()) return;
    const controller = new AbortController();
    const { signal } = controller;
    let pending = false;
    let queued: Action | undefined;
    let retries = 0;
    let timer: number | undefined;
    let permission: PermissionStatus | undefined;
    const report = (status: Status) => {
      if (!signal.aborted) setState({ owner: uid, status });
    };
    async function sync(action?: Action) {
      if (signal.aborted || !uid) return;
      if (pending) {
        // Focus can start a background check just before a tap.
        if (action) queued = action;
        return;
      }
      pending = true;
      clearTimeout(timer);
      if (action) {
        retries = 0;
        report('connecting');
      }
      try {
        if (action === 'disable') {
          await disablePush();
          report('off');
        } else {
          const on = await connectPush(uid, action === 'enable', signal);
          report(on ? 'on' : Notification.permission === 'denied' ? 'blocked' : 'off');
        }
        retries = 0;
      } catch {
        if (signal.aborted) return;
        report('error');
        if (action !== 'disable' && Notification.permission === 'granted' && retries < 3) {
          timer = window.setTimeout(() => void sync(), [2000, 8000, 30000][retries++]);
        }
      } finally {
        pending = false;
        if (queued) {
          const next = queued;
          queued = undefined;
          void sync(next);
        }
      }
    }
    const refresh = () => {
      if (!document.hidden) void sync();
    };
    change.current = sync;
    void sync();
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    navigator.permissions?.query({ name: 'notifications' }).then(result => {
      if (signal.aborted) return;
      permission = result;
      permission.addEventListener('change', refresh);
    }).catch(() => { /* Safari can report permission changes on focus instead. */ });
    return () => {
      controller.abort();
      change.current = () => {};
      clearTimeout(timer);
      permission?.removeEventListener('change', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [uid]);

  const status = state.owner === uid ? state.status : 'checking';
  return <DevicePush.Provider value={{ status, change: action => change.current(action) }}>
    {children}
  </DevicePush.Provider>;
}
