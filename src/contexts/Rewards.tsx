import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getRewardConfig } from '../services/pixels';

const Reward = createContext<number | null>(null);

export function RewardsProvider({ children }: { children: ReactNode }) {
  const [amount, setAmount] = useState<number | null>(null);
  useEffect(() => {
    let revision = 0;
    const refresh = async () => {
      const request = ++revision;
      const config = await getRewardConfig();
      if (request === revision) setAmount(config.referralSignup);
    };
    void refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('rewards-changed', refresh);
    return () => {
      revision++;
      window.removeEventListener('focus', refresh);
      window.removeEventListener('rewards-changed', refresh);
    };
  }, []);
  return <Reward.Provider value={amount}>{children}</Reward.Provider>;
}

export function ReferralAmount() {
  return <>{useContext(Reward) ?? '…'}</>;
}
