import test from 'node:test'
import assert from 'node:assert/strict'
import { findListings } from '../data/externalListings'

const now = Date.parse('2026-12-26T18:00:00Z')

test('external listings are distinct, searchable and do not duplicate loaded cards', () => {
  const all = findListings({}, now)
  assert.equal(new Set(all.map(row => row.url)).size, 39)
  assert.ok(all.every(row => new URL(row.url).protocol === 'https:'))
  for (const category of ['Hackathons', 'Internships', 'Events']) {
    assert.equal(findListings({category}, now).length, 10)
  }
  const matches = findListings({mode: 'Online', query: 'honda'}, now)
  assert.equal(matches.length, 1)
  assert.equal(findListings({query: 'honda', existing: [{officialUrl: matches[0].url + '/'}]}, now).length, 0)
})

test('event starts and internship review dates are never used as closing deadlines', () => {
  const closing = findListings({days: '30'}, now)
  assert.ok(closing.length && closing.every(row => row.deadline))
  assert.equal(findListings({category: 'Internships'}, Date.parse('2027-01-09T00:00:00+05:30')).length, 0)
  assert.equal(findListings({query: 'SOZO'}, Date.parse('2027-01-03T23:59:00+05:30')).length, 0)
  assert.ok(findListings({}, Date.parse('2028-01-01')).every(row => row.selfPaced))
})
