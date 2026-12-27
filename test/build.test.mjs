import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { build } from '../build.mjs';

const repo = path.resolve(import.meta.dirname, '..');
let root, out;
beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'cats-'));
  out = path.join(root, 'dist');
  for (const d of ['content', 'photos', 'static', 'site.config.json']) await fs.cp(path.join(repo, d), path.join(root, d), { recursive: true });
  await fs.rm(path.join(root, 'content/cats'), { recursive: true });
  await fs.mkdir(path.join(root, 'content/cats'));
});
const cat = (slug, data) => fs.writeFile(path.join(root, `content/cats/${slug}.json`), JSON.stringify({ name: 'Juniper', status: 'ready', group: 'Adult', bio: 'Shy.', ...data }));
const read = (f) => fs.readFile(path.join(out, f), 'utf8');
const exists = (f) => fs.access(path.join(out, f)).then(() => true, () => false);

test('each status shows in the right place', async () => {
  await cat('a', { name: 'Readycat' });
  await cat('b', { name: 'Homecat', status: 'adopted' });
  await cat('c', { name: 'Secretcat', status: 'hidden' });
  await build({ root, out });
  const html = await read('index.html');
  assert.match(html, /Meet Readycat/);
  assert.doesNotMatch(html, /Meet Homecat/);
  assert.match(html, /Found their homes[\s\S]*Homecat/);
  assert.doesNotMatch(html, /Secretcat/);
  assert.equal(await exists('cats/c.html'), false);
});

test('launching removes sample cats, notes and unfilled details', async () => {
  await cat('a', { name: 'Samplecat', sample: true });
  await cat('b', { name: 'Realcat' });
  const settings = path.join(root, 'content/settings.json');
  await fs.writeFile(settings, JSON.stringify({ ...JSON.parse(await fs.readFile(settings, 'utf8')), donate_url: '' }));
  await build({ root, out, config: { launched: false } });
  assert.match(await read('index.html'), /Samplecat[\s\S]*\[ADD DONATION LINK\]/);
  await build({ root, out, config: { launched: true, url: 'https://example.org' } });
  const html = await read('index.html');
  assert.doesNotMatch(html, /Samplecat|\[ADD|noindex|Draft website/);
  assert.match(html, /Realcat/);
  assert.match(await read('cats/b.html'), /og:url" content="https:\/\/example.org\/cats\/b"/);
});

test('photos lose their location, get smaller, and get a new name when replaced', async () => {
  await sharp({ create: { width: 4000, height: 3000, channels: 3, background: 'teal' } }).withExif({ IFD3: { GPSLatitudeRef: 'N' } }).jpeg().toFile(path.join(root, 'photos/big.jpg'));
  await cat('a', { photo: '/photos/big.jpg' });
  await build({ root, out });
  const photo = async () => (await read('index.html')).match(/photos\/a-\w+\.webp/)[0];
  const first = await photo();
  const meta = await sharp(path.join(out, first)).metadata();
  assert.equal(meta.width, 1200);
  assert.equal(meta.exif, undefined);
  assert.equal(await exists('photos/big.jpg'), false);
  await sharp({ create: { width: 900, height: 900, channels: 3, background: 'red' } }).jpeg().toFile(path.join(root, 'photos/big.jpg'));
  await build({ root, out });
  assert.notEqual(await photo(), first);
});

test('a missing, broken or outside photo falls back to the drawing', async () => {
  await fs.writeFile(path.join(root, 'photos/bad.jpg'), 'not a photo');
  await cat('a', { photo: '/photos/gone.jpg' });
  await cat('b', { photo: '/photos/bad.jpg' });
  await cat('c', { photo: '/../site.config.json' });
  const { warnings } = await build({ root, out });
  assert.equal(warnings.length, 3);
  assert.equal((await read('index.html')).match(/photo none/g).length, 3);
});

test('typed text cannot add code, and only https links are used', async () => {
  await cat('a', { bio: '<script>alert(1)</script>' });
  const file = path.join(root, 'content/settings.json');
  await fs.writeFile(file, JSON.stringify({ email: 'a@example.org', donate_url: 'javascript:alert(1)' }));
  await build({ root, out });
  const html = await read('index.html');
  assert.doesNotMatch(html, /<script>alert|javascript:/);
  assert.match(html, /&lt;script&gt;/);
});

test('an unknown status stops the build, so the live site stays as it was', async () => {
  await cat('a', { status: 'maybe' });
  await assert.rejects(build({ root, out }), /status/);
});

test('no cats at all still builds', async () => {
  await build({ root, out });
  assert.match(await read('index.html'), /No cats are listed right now/);
});
