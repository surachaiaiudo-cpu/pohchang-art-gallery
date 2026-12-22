import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checklist, cleanSetup, parseSetup, categoriesText } from '../public/js/setup-checklist.js';

const bad = (m) => new Error(m);

test('cleanSetup keeps known answers and hand ticks only', () => {
  const s = JSON.parse(cleanSetup({ type: 'workshop', answers: { coordinators: 1, x: true }, done: { captions: true, hack: true } }, bad));
  assert.equal(s.type, 'workshop');
  assert.equal(s.answers.coordinators, true);
  assert.equal(s.answers.x, undefined);
  assert.deepEqual(s.done, { captions: true });
  assert.equal(cleanSetup('', bad), '');
  assert.throws(() => cleanSetup({ type: 'party' }, bad));
  assert.equal(parseSetup('not json'), null);
  assert.equal(parseSetup(''), null);
});

test('no checklist for exhibitions opened before the wizard', () => {
  assert.deepEqual(checklist({ slug: 'x', setup: null }), []);
});

test('open call: items tick from the data, warning when the switch is on but closed for work', () => {
  const ex = {
    slug: 'a', setup: { type: 'open_call', answers: { panel: true, invited: true }, done: { test_submit: true } },
    has_storage: true, title_en: 'A', statement_th: '', hero_url: '', categories: [{ name: 'จิตรกรรม', invited: false }],
    accepting: 1, submission: { open: false, reason: 'ยังไม่ได้กำหนดวันปิดรับผลงาน' }, submission_opens_at: '', submission_closes_at: '',
    review_panel_size: 5, status: 'draft', on_view: 0
  };
  const items = checklist(ex, { counts: { submitted: 0, shown: 0 }, reviewers: 2, now: Date.parse('2026-12-22T05:00:00Z') });
  const by = Object.fromEntries(items.map((i) => [i.key, i]));
  assert.equal(by.storage.done, true);
  assert.equal(by.statement.done, false);
  assert.equal(by.invited.done, false);
  assert.ok(by.accepting.warn.includes('ยังไม่ได้กำหนดวันปิดรับผลงาน'));
  assert.equal(by.test_submit.done, true);
  assert.equal(by.test_submit.manual, true);
  assert.equal(by.panel.done, false);
  assert.equal(by.faculty, undefined);
  assert.ok(by.storage.link.startsWith('/manage/a#settings:'));
});

test('workshop: roster items, and a warning when signing closed with artists unsigned', () => {
  const ex = { slug: 'w', setup: { type: 'workshop', answers: { coordinators: true, acceptance: true }, done: {} }, categories: [], submission: {} };
  const roster = {
    artists: [
      { roster: 'selected', coordinator_id: 1, notified_at: 'x', accepted_at: 'y', artist_no: 1 },
      { roster: 'selected', coordinator_id: null, notified_at: null, accepted_at: null },
      { roster: 'not_selected' },
      { roster: '', withdrawn: 1 }
    ],
    accept: { closes_on: '2026-12-15' }
  };
  const items = checklist(ex, { counts: {}, roster, now: Date.parse('2026-12-22T05:00:00Z') });
  const by = Object.fromEntries(items.map((i) => [i.key, i]));
  assert.equal(by.considered.done, true); // the withdrawn artist does not count
  assert.equal(by.coordinators.done, false);
  assert.equal(by.notified.done, false);
  assert.ok(by.accept_date.warn.includes('1 ท่าน'));
  assert.equal(by.numbers.done, true);
  assert.equal(by.call_dates, undefined); // no sample works asked for
});

test('categoriesText keeps the * and ** marks', () => {
  assert.equal(categoriesText([{ name: 'ก', invited: true, faculty: true, en: 'A', subs: [] }, { name: 'ข', subs: ['x'] }]), '** ก | A\nข: x');
});

test('space use: requester kept (back office), needs a name or organisation, has the send-link item', () => {
  const s = JSON.parse(cleanSetup({ type: 'space', answers: {}, requester: { name: 'สมศรี', email: 'a@b.c', kind: 'student', extra: 'x' } }, bad));
  assert.deepEqual(s.requester, { name: 'สมศรี', org: '', email: 'a@b.c', phone: '', kind: 'student' });
  assert.throws(() => cleanSetup({ type: 'space', requester: {} }, bad));
  const items = checklist({ slug: 's', setup: s, categories: [], submission: {} }, { counts: {} });
  const keys = items.map((i) => i.key);
  assert.ok(keys.includes('send_link'));
  assert.ok(keys.includes('call_dates'));
});
