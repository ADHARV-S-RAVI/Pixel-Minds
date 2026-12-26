import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Opportunity } from '../types';
import { rankRecommendations, RECOMMENDATION_WEIGHTS, scoreOpportunity } from '../utils/recommendations';

const now = Date.UTC(2026, 11, 12);
const opportunity = (id: string, overrides: Partial<Opportunity> = {}): Opportunity => ({
  id,
  title: `${id} opportunity`,
  description: 'A practical program for student developers with project mentorship and learning resources.',
  category: 'Hackathons',
  organizer: `Organizer ${id}`,
  deadline: now + 20 * 86400000,
  startDate: now,
  endDate: now,
  location: 'Online',
  mode: 'online',
  eligibility: 'Students',
  skills: ['JavaScript'],
  officialUrl: 'https://example.org/apply',
  status: 'published',
  views: 0,
  applyClicks: 0,
  shares: 0,
  source: 'admin',
  createdBy: 'team',
  createdAt: now - 2 * 86400000,
  updatedAt: now,
  ...overrides
});

describe('explainable story recommendations', () => {
  it('uses configured weights with upload freshness at 35 percent', () => {
    assert.equal(RECOMMENDATION_WEIGHTS.freshness, 0.35);
    assert.equal(Object.values(RECOMMENDATION_WEIGHTS).reduce((sum, weight) => sum + weight, 0), 1);
  });

  it('scores newer uploads and near deadlines higher on their respective signals', () => {
    const newer = opportunity('new', { createdAt: now });
    const older = opportunity('old', { createdAt: now - 60 * 86400000 });
    const urgent = opportunity('urgent', { deadline: now + 86400000 });
    assert.ok(scoreOpportunity(newer, { now }).freshness > scoreOpportunity(older, { now }).freshness);
    assert.ok(scoreOpportunity(urgent, { now }).urgency > scoreOpportunity(newer, { now }).urgency);
  });

  it('does not rank using engagement counters', () => {
    const baseline = opportunity('baseline');
    const inflated = opportunity('inflated', { views: 1_000_000, applyClicks: 1_000_000, shares: 1_000_000 });
    assert.equal(scoreOpportunity(baseline, { now }).total, scoreOpportunity(inflated, { now }).total);
  });

  it('personalizes from course/branch and saved category or skills, with a neutral anonymous fallback', () => {
    const dataScience = opportunity('data-science', { title: 'Data science internship', category: 'Internships', skills: ['Python', 'Machine Learning'] });
    const generic = opportunity('generic', { title: 'General builder program', category: 'Events', skills: ['Design'] });
    const profileScore = scoreOpportunity(dataScience, { profile: { course: 'Computer Science' }, now });
    const savedScore = scoreOpportunity(dataScience, { savedOpportunities: [opportunity('saved', { category: 'Internships', skills: ['Python'] })], now });
    const anonymousScore = scoreOpportunity(generic, { now });
    assert.ok(profileScore.interest > 0);
    assert.equal(savedScore.interest, 1);
    assert.equal(anonymousScore.interest, 0.5);
  });

  it('excludes expired items, diversifies adjacent categories, and stays deterministic', () => {
    const items = [
      opportunity('h1', { category: 'Hackathons', organizer: 'Same Org', createdAt: now }),
      opportunity('h2', { category: 'Hackathons', organizer: 'Same Org', createdAt: now - 86400000 }),
      opportunity('i1', { category: 'Internships', organizer: 'Other Org' }),
      opportunity('expired', { deadline: now })
    ];
    const ranked = rankRecommendations(items, { now });
    assert.equal(ranked.length, 3);
    assert.equal(ranked[0].id, 'h1');
    assert.notEqual(ranked[0].category, ranked[1].category);
    assert.deepEqual(rankRecommendations(items, { now }).map((item) => item.id), ranked.map((item) => item.id));
  });
});

it('matches related items and excludes the current, closed, archived and ended rolling items', () => {
  const current = opportunity('current');
  const related = opportunity('related');
  const rolling = opportunity('rolling', {deadline: 0, category: 'Events', skills: []});
  const pool = [current, rolling, opportunity('closed', {deadline: now - 1}),
    opportunity('ended', {deadline: 0, hasScheduledDates: true, endDate: now - 1}),
    opportunity('archived', {status: 'archived'}), related];
  assert.deepEqual(rankRecommendations(pool, {now, current}).map(o => o.id), ['related','rolling']);
  assert.deepEqual(rankRecommendations(pool, {now, current, limit: 1}), [related]);
});
