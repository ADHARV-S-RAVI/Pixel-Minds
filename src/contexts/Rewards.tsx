import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getRewardConfig } from '../services/pixels';

type Rewards = Awaited<ReturnType<typeof getRewardConfig>>;
const Reward = createContext<Rewards | null>(null);

export function RewardsProvider({ children }: { children: ReactNode }) {
  const [rewards, setRewards] = useState<Rewards | null>(null);
  useEffect(() => {
    let revision = 0;
    const refresh = async () => {
      const request = ++revision;
      const config = await getRewardConfig();
      if (request === revision) setRewards(config);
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
  return <Reward.Provider value={rewards}>{children}</Reward.Provider>;
}

export function ReferralAmount() {
  return <>{useContext(Reward)?.referralSignup ?? '…'}</>;
}

export function ApprovalAmount() {
  return <>{useContext(Reward)?.approvedOpportunity ?? '…'}</>;
}
