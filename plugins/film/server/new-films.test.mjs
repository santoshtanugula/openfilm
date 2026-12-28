import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newFilms } from './new-films.mjs';

const HOUR = 3_600_000;
const film = (clip = '<img src="a.png#t=0,3" id="a">', w = 1080, h = 1920) =>
  `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=${w}, height=${h}">\n</head>\n<body>\n<section>\n${clip}\n</section>\n</body>\n</html>\n`;

async function place(t) {
  const dir = await mkdtemp(join(tmpdir(), 'of-new-films-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const now = Date.now();
  return {
    dir, now,
    async project(id, text, at) {
      const path = join(dir, id);
      await mkdir(path, { recursive: true });
      if (text != null) {
        await writeFile(join(path, 'a.png'), 'x');
        await writeFile(join(path, 'film.html'), text);
        for (const file of ['a.png', 'film.html']) await utimes(join(path, file), new Date(at), new Date(at));
      }
      return { id, name: 'Film ' + id, path, duration: 3 };
    },
  };
}
const none = async () => [];

test('films changed since then, the newest first; empty, unread, untouched and missing ones left out', async (t) => {
  const { now, project } = await place(t);
  const projects = [
    await project('older', film(), now - 5 * HOUR),
    await project('newer', film(), now - HOUR),
    await project('untouched', film(), now - 50 * HOUR),
    await project('empty', film(''), now - HOUR),
    await project('halfway', film().slice(0, 90), now - HOUR),
    await project('none', null, 0),
    { ...await project('gone', film(), now - HOUR), missing: true },
  ];
  const films = await newFilms(now - 10 * HOUR, { projects, exportsOf: none });
  assert.deepEqual(films.map((f) => f.id), ['newer', 'older']);
  assert.deepEqual(films[0].stage, { w: 1080, h: 1920 });
  assert.equal(films[0].name, 'Film newer');
  assert.equal(films[0].duration, 3);
  assert.equal(films[0].export, null);
  assert.ok(Math.abs(films[0].changed - (now - HOUR)) < 2);
});

test('an export stands for a film only when it is the whole of it, as it is now, and its file is there', async (t) => {
  const { dir, now, project } = await place(t);
  const one = await project('one', film(), now - 3 * HOUR);
  const job = async (id, over = {}, ask = {}) => {
    const file = join(dir, id + '.mp4');
    if (!over.gone) await writeFile(file, 'video');
    return { id, project: 'one', name: 'Film one', kind: 'video', status: 'done', ask: { kind: 'video', codec: 'h264', ...ask }, at: now - 2 * HOUR, startedAt: now - 2 * HOUR, finishedAt: now - HOUR, outputs: [file], ...over };
  };
  const pick = async (jobs) => (await newFilms(now - 10 * HOUR, { projects: [one], exportsOf: async () => jobs }))[0].export;
  const good = await job('good');
  assert.deepEqual(await pick([good]), { jobId: 'good', path: good.outputs[0], name: 'Film one', finishedAt: good.finishedAt });
  assert.equal(await pick([
    await job('stretch', {}, { range: [0, 1] }), await job('clip', {}, { clip: 'a' }), await job('alpha', {}, { codec: 'prores4444' }),
    await job('failed', { status: 'failed' }), await job('sound', { kind: 'audio' }),
    await job('before', { at: now - 4 * HOUR, startedAt: now - 4 * HOUR }), await job('deleted', { gone: true }),
  ]), null);
  const later = await job('later', { finishedAt: now });
  assert.equal((await pick([good, later])).jobId, 'later');
});

test('one project whose exports cannot be read does not take the others with it', async (t) => {
  const { now, project } = await place(t);
  const films = await newFilms(0, { projects: [await project('a', film(), now)], exportsOf: async () => { throw new Error('denied'); } });
  assert.deepEqual(films.map((f) => [f.id, f.export]), [['a', null]]);
});
