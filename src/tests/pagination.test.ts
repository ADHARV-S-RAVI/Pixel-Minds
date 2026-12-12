import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPageCount, normalizePage, paginateItems } from '../utils/pagination';

describe('pagination range and page math', () => {
  it('handles empty, single-record, and exact-page datasets', () => {
    assert.equal(getPageCount(0, 12), 0);
    assert.deepEqual(paginateItems([], 1, 12), []);
    assert.deepEqual(paginateItems(['only'], 1, 12), ['only']);
    assert.equal(getPageCount(12, 12), 1);
  });

  it('uses inclusive page boundaries for a partial final page', () => {
    const values = Array.from({ length: 13 }, (_, index) => index + 1);
    assert.deepEqual(paginateItems(values, 1, 12), values.slice(0, 12));
    assert.deepEqual(paginateItems(values, 2, 12), [13]);
    assert.equal(getPageCount(values.length, 12), 2);
  });

  it('clamps stale page numbers after filtering or deletion', () => {
    assert.equal(normalizePage(8, 13, 12), 2);
    assert.equal(normalizePage(8, 0, 12), 1);
    assert.deepEqual(paginateItems([1, 2, 3], 8, 2), [3]);
  });
});
