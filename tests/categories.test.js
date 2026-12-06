import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CATEGORIES, parseCategories, normalizeCategories, checkCategory, needsVideo } from '../functions/_lib/categories.js';

test('the default list has the 6 groups and the mixed-media sub-types', () => {
  const c = parseCategories(DEFAULT_CATEGORIES);
  assert.deepEqual(c.map((x) => x.name), ['จิตรกรรม', 'ประติมากรรม', 'ภาพพิมพ์', 'เซรามิกส์', 'ศิลปะไทย', 'Mixed media technique']);
  assert.deepEqual(c[5].subs, ['2D', '3D', 'วิดีโออาร์ต', 'Digital art']);
});

test('curator text is cleaned: blanks, duplicates and spacing', () => {
  assert.equal(normalizeCategories('  จิตรกรรม \n\nจิตรกรรม\nสื่อผสม :  2D ,, 3D , 2D '), 'จิตรกรรม\nสื่อผสม: 2D, 3D');
  assert.equal(normalizeCategories(''), '');
});

test('a work must use a listed category and, when there are sub-types, one of them', () => {
  const c = parseCategories(DEFAULT_CATEGORIES);
  assert.deepEqual(checkCategory(c, 'จิตรกรรม', 'ignored'), { category: 'จิตรกรรม', subcategory: '' });
  assert.deepEqual(checkCategory(c, 'Mixed media technique', '3D'), { category: 'Mixed media technique', subcategory: '3D' });
  assert.throws(() => checkCategory(c, '', ''));
  assert.throws(() => checkCategory(c, 'ภาพถ่าย', ''));
  assert.throws(() => checkCategory(c, 'Mixed media technique', ''));
  assert.throws(() => checkCategory(c, 'Mixed media technique', '4D'));
  assert.deepEqual(checkCategory([], '', ''), { category: '', subcategory: '' }); // exhibition without categories
});

test('video art needs a video link', () => {
  assert.equal(needsVideo('Mixed media technique', 'วิดีโออาร์ต'), true);
  assert.equal(needsVideo('Mixed media technique', 'Digital art'), false);
  assert.equal(needsVideo('Video installation', ''), true);
});

test('categories carry English and Chinese labels; works store the first (Thai) label', () => {
  const c = parseCategories(DEFAULT_CATEGORIES);
  assert.equal(c[0].en, 'Painting');
  assert.equal(c[0].zh, '绘画');
  assert.equal(c[5].zh, '综合材料技法');
  assert.deepEqual(c[5].subLabels['วิดีโออาร์ต'], { en: 'Video art', zh: '录像艺术' });
  // round trip keeps the labels
  assert.equal(normalizeCategories(DEFAULT_CATEGORIES), DEFAULT_CATEGORIES);
  assert.equal(normalizeCategories('ภาพถ่าย |  | 摄影'), 'ภาพถ่าย |  | 摄影');
});

test('invited group: "*" line, first in the list, hidden from the public form, kept when saved', async () => {
  const { parseCategories, formatCategories, normalizeCategories, publicCategories, isInvited, invitedNames } = await import('../functions/_lib/categories.js');
  const text = 'จิตรกรรม | Painting | 绘画\n* ผู้ทรงคุณวุฒิของโครงการ | Invited Artists | 特邀艺术家\nประติมากรรม';
  const list = parseCategories(text);
  assert.deepEqual(list.map((c) => c.name), ['ผู้ทรงคุณวุฒิของโครงการ', 'จิตรกรรม', 'ประติมากรรม']);
  assert.equal(list[0].invited, true);
  assert.equal(list[0].en, 'Invited Artists');
  assert.equal(list[1].invited, false);
  assert.deepEqual(publicCategories(list).map((c) => c.name), ['จิตรกรรม', 'ประติมากรรม']);
  assert.ok(isInvited(list, 'ผู้ทรงคุณวุฒิของโครงการ'));
  assert.ok(!isInvited(list, 'จิตรกรรม'));
  assert.deepEqual([...invitedNames(list)], ['ผู้ทรงคุณวุฒิของโครงการ']);
  assert.equal(formatCategories(list).split('\n')[0], '* ผู้ทรงคุณวุฒิของโครงการ | Invited Artists | 特邀艺术家');
  assert.equal(normalizeCategories(formatCategories(list)), formatCategories(list));
});

test('faculty group: "**" line, invited too, only it through the faculty link, kept when saved', async () => {
  const { parseCategories, formatCategories, normalizeCategories, publicCategories, facultyCategories, isInvited, isFaculty } = await import('../functions/_lib/categories.js');
  const text = 'จิตรกรรม\n* ผู้ทรงคุณวุฒิของโครงการ | Invited Artists | 特邀艺术家\n** อาจารย์วิทยาลัยเพาะช่าง | Poh-Chang Artists';
  const list = parseCategories(text);
  assert.deepEqual(list.map((c) => c.name), ['ผู้ทรงคุณวุฒิของโครงการ', 'อาจารย์วิทยาลัยเพาะช่าง', 'จิตรกรรม']);
  assert.equal(list[1].faculty, true);
  assert.equal(list[1].invited, true);
  assert.equal(list[1].en, 'Poh-Chang Artists');
  assert.equal(list[0].faculty, false);
  assert.deepEqual(publicCategories(list).map((c) => c.name), ['จิตรกรรม']);
  assert.deepEqual(facultyCategories(list).map((c) => c.name), ['อาจารย์วิทยาลัยเพาะช่าง']);
  assert.ok(isFaculty(list, 'อาจารย์วิทยาลัยเพาะช่าง') && isInvited(list, 'อาจารย์วิทยาลัยเพาะช่าง'));
  assert.ok(!isFaculty(list, 'ผู้ทรงคุณวุฒิของโครงการ'));
  assert.equal(formatCategories(list).split('\n')[1], '** อาจารย์วิทยาลัยเพาะช่าง | Poh-Chang Artists');
  assert.equal(parseCategories('*  * อาจารย์')[0].faculty, true);
  assert.equal(normalizeCategories(formatCategories(list)), formatCategories(list));
});
