import type { Opportunity, User } from '../types';

export const RECOMMENDATION_WEIGHTS = {
  interest: 0.35,
  urgency: 0.25,
  freshness: 0.35,
  quality: 0.05
} as const;

export interface RecommendationContext {
  profile?: Partial<User> | null;
  savedOpportunities?: Opportunity[];
  now?: number;
}

export interface RecommendationScore {
  interest: number;
  urgency: number;
  freshness: number;
  quality: number;
  total: number;
}

const clean = (value: unknown) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

const words = (value: unknown) => clean(value)
  .split(/[^a-z0-9+#]+/)
  .filter((word) => word.length > 2);

const timestamp = (value: unknown): number => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Date.parse(value) || 0;
  return 0;
};

const opportunityText = (opportunity: Opportunity) => clean([
  opportunity.title,
  opportunity.description,
  opportunity.category,
  opportunity.organizer,
  opportunity.location,
  opportunity.skills.join(' ')
].join(' '));

export const scoreOpportunity = (
  opportunity: Opportunity,
  context: RecommendationContext = {}
): RecommendationScore => {
  const now = context.now ?? Date.now();
  const deadline = timestamp(opportunity.deadline);
  const createdAt = timestamp(opportunity.createdAt);
  const daysUntilDeadline = Math.max(0, (deadline - now) / 86400000);
  const ageDays = createdAt > 0 ? Math.max(0, (now - createdAt) / 86400000) : 365;

  const profileTerms = [context.profile?.course, context.profile?.branch,
    ...(((context.profile as any)?.interests || []) as unknown[])]
    .flatMap(words);
  const savedSignals = (context.savedOpportunities || []).flatMap((saved) => [
    ...words(saved.category), ...saved.skills.flatMap(words)
  ]);
  const signals = [
    ...profileTerms.map((term) => ({ term, weight: 1 })),
    ...savedSignals.map((term) => ({ term, weight: 2 }))
  ];
  const text = opportunityText(opportunity);
  const matchedWeight = signals.reduce((sum, signal) => sum + (text.includes(signal.term) ? signal.weight : 0), 0);
  const totalSignalWeight = signals.reduce((sum, signal) => sum + signal.weight, 0);
  const interest = totalSignalWeight > 0 ? matchedWeight / totalSignalWeight : 0.5;
  const urgency = Math.exp(-daysUntilDeadline / 21);
  const freshness = Math.exp(-ageDays / 30);
  const hasSecureApplyLink = /^https:\/\//i.test(opportunity.officialUrl || '');
  const hasUsefulDescription = (opportunity.description || '').trim().length >= 100;
  const quality = ((opportunity.source === 'admin' ? 1 : 0.55)
    + (hasSecureApplyLink ? 1 : 0.35)
    + (hasUsefulDescription ? 1 : 0.4)) / 3;

  return {
    interest,
    urgency,
    freshness,
    quality,
    total: interest * RECOMMENDATION_WEIGHTS.interest
      + urgency * RECOMMENDATION_WEIGHTS.urgency
      + freshness * RECOMMENDATION_WEIGHTS.freshness
      + quality * RECOMMENDATION_WEIGHTS.quality
  };
};

/** Rank active items deterministically while gently spacing repeated categories and organizers. */
export const rankRecommendations = (
  opportunities: Opportunity[],
  context: RecommendationContext = {}
): Opportunity[] => {
  const now = context.now ?? Date.now();
  const candidates = opportunities
    .filter((opportunity) => timestamp(opportunity.deadline) > now)
    .map((opportunity, index) => ({
      opportunity,
      index,
      score: scoreOpportunity(opportunity, { ...context, now }).total,
      category: clean(opportunity.category),
      organizer: clean(opportunity.organizer)
    }))
    .sort((a, b) => b.score - a.score
      || timestamp(b.opportunity.createdAt) - timestamp(a.opportunity.createdAt)
      || timestamp(a.opportunity.deadline) - timestamp(b.opportunity.deadline)
      || String(a.opportunity.id).localeCompare(String(b.opportunity.id))
      || a.index - b.index);

  const ranked: typeof candidates = [];
  while (candidates.length) {
    let bestIndex = 0;
    let bestAdjustedScore = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < candidates.length; index++) {
      const candidate = candidates[index];
      const sameRecentCategory = ranked.slice(-2).filter((item) => item.category === candidate.category).length;
      const sameRecentOrganizer = ranked.slice(-2).filter((item) => item.organizer === candidate.organizer).length;
      const adjustedScore = candidate.score - sameRecentCategory * 0.08 - sameRecentOrganizer * 0.06;
      if (adjustedScore > bestAdjustedScore) {
        bestAdjustedScore = adjustedScore;
        bestIndex = index;
      }
    }
    ranked.push(candidates.splice(bestIndex, 1)[0]);
  }

  return ranked.map((item) => item.opportunity);
};
