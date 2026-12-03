import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSelection, blocks, displayName, compareRow } from '../public/js/selection-report-data.js';

const cats = [{ name: 'จิตรกรรม', en: 'Painting' }, { name: 'ประติมากรรม', en: 'Sculpture' }];
const A = (id, o) => ({ id, name_th: '', name_en: '', channel: 2, roster: '', artist_no: null, withdrawn: 0, categories: [], ...o });
const artists = [
  A(1, { name_th: 'ข ศิลปิน', roster: 'selected', artist_no: 3, categories: ['จิตรกรรม'] }),
  A(2, { name_th: 'ก ศิลปิน', roster: 'selected', artist_no: 1, categories: ['จิตรกรรม', 'ประติมากรรม'] }),
  A(3, { name_en: 'Zed', roster: 'not_selected', categories: ['ประติมากรรม'] }),
  A(4, { name_th: 'ค', roster: '', categories: ['จิตรกรรม'] }),
  A(5, { name_th: 'ง', roster: 'not_selected', channel: 1, categories: [] }),
  A(6, { name_th: 'จ', roster: 'selected', withdrawn: 1, categories: ['Mixed'] })
];

test('counts each artist once; three parts', () => {
  const r = buildSelection(artists, { categories: cats });
  assert.deepEqual(r.counts, { selected: 3, not_selected: 2, pending: 1, withdrawn: 1, all: 6, considered: 5 });
  assert.equal(r.parts[0].key, 'selected');
  assert.equal(r.parts[0].total, 3);
  assert.equal(r.parts[1].total, 2);
  assert.deepEqual(r.parts.map((p) => p.key), ['selected', 'not_selected', 'pending']);
  assert.deepEqual(r.parts[2].groups.map((g) => [g.cat.key, g.rows.map((a) => a.id)]), [['จิตรกรรม', [4]]]);
  assert.equal(buildSelection(artists, { categories: cats, pending: false }).parts.length, 2);
  assert.equal(buildSelection([A(9, { roster: null })]).parts[2].total, 1);
});

test('groups by category in list order; artist in two categories appears in both; unknown and none last', () => {
  const r = buildSelection(artists, { categories: cats });
  const pass = r.parts[0].groups.map((g) => [g.cat.key, g.rows.map((a) => a.id)]);
  assert.deepEqual(pass, [['จิตรกรรม', [2, 1]], ['ประติมากรรม', [2]], ['Mixed', [6]]]);
  const fail = r.parts[1].groups.map((g) => [g.cat.key, g.rows.map((a) => a.id)]);
  assert.deepEqual(fail, [['ประติมากรรม', [3]], ['', [5]]]);
  assert.equal(r.parts[0].groups[0].rows[0].no, '001');
  assert.deepEqual(r.summary.map((s) => [s.cat.key, s.selected, s.not_selected, s.pending]),
    [['จิตรกรรม', 2, 0, 1], ['ประติมากรรม', 1, 1, 0], ['Mixed', 1, 0, 0], ['', 0, 1, 0]]);
});

test('channel filter', () => {
  const r = buildSelection(artists, { categories: cats, channels: [2, 4] });
  assert.equal(r.counts.not_selected, 1);
  assert.equal(r.counts.all, 5);
});

test('order: numbered first by number, then by name', () => {
  const s = [A(1, { name_th: 'ข' }), A(2, { name_th: 'ก', artist_no: 5 }), A(3, { name_th: 'ก' }), A(4, { artist_no: 2 })].sort(compareRow);
  assert.deepEqual(s.map((a) => a.id), [4, 2, 3, 1]);
});

test('display name and blocks', () => {
  assert.deepEqual(displayName({ name_th: 'สมชาย', name_en: 'Somchai', academic_title_th: 'ผศ.' }), { main: 'ผศ. สมชาย', second: 'Somchai' });
  assert.deepEqual(displayName({ name_en: 'Ann' }), { main: 'Ann', second: '' });
  const b = blocks(buildSelection([A(1, { name_th: 'ก', roster: 'selected', categories: ['จิตรกรรม'] })], { categories: cats }));
  assert.deepEqual(b.map((x) => x.type), ['part', 'cat', 'row', 'part', 'empty', 'part', 'empty']);
  assert.equal(b[2].first, true);
});
