import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderWithHashtags } from '../utils/text';
import { getOpportunityDeadlineInfo, validateOpportunityDates } from '../utils/dateUtils';

test('community links keep URL fragments, query strings and surrounding text', () => {
  const html = renderToStaticMarkup(renderWithHashtags('Join https://chat.whatsapp.com/Abc?x=1&y=2#invite. #builders'));
  assert.match(html, /href="https:\/\/chat.whatsapp.com\/Abc\?x=1&amp;y=2#invite"/);
  assert.match(html, /rel="noopener noreferrer nofollow ugc"/);
  assert.match(html, /<\/a>\. /);
  assert.match(html, /href="\/feed\?tag=builders"/);
  assert.doesNotMatch(renderToStaticMarkup(renderWithHashtags('javascript:alert(1)')), /href=/);
});

test('rolling deadlines stay active without bypassing event date checks', () => {
  for (const value of [null, 0]) {
    const info = getOpportunityDeadlineInfo(value);
    assert.equal(info.isExpired, false);
    assert.equal(info.formattedDeadline, 'Rolling');
    assert.ok(info.daysRemaining > 30);
  }
  assert.equal(validateOpportunityDates({ deadline: '' }).valid, true);
  assert.equal(validateOpportunityDates({ deadline: '', startDate: '2030-05-02', endDate: '2030-05-01' }).valid, false);
  assert.equal(validateOpportunityDates({ deadline: 'invalid' }).valid, false);
});
