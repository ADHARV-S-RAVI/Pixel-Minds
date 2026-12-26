import { createContext, useContext } from 'react';

export type Status = 'checking' | 'off' | 'connecting' | 'on' | 'blocked' | 'error';
export type Action = 'enable' | 'disable';
export const DevicePush = createContext<{ status: Status; change: (action: Action) => void }>({
  status: 'checking', change: () => {}
});
export const useDevicePush = () => useContext(DevicePush);
