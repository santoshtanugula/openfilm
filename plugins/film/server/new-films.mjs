// @ts-check
/**
 * The films that changed since a moment, over every project of the list: what the creator studio's New films shows a
 * person of the work done while they were away. A film is one that reads and has something on it; a file half written
 * (its agent still at it) is left for the next time it is asked.
 */
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { FILM_FILE, readFilmFile } from '../lib/film-doc.mjs';
import { exportedVideos } from './community-film.mjs';

/** @typedef {import('./exports.mjs').ExportJob} ExportJob */
/** @typedef {{ id: string, name: string, path: string, duration?: number | null, missing?: boolean }} Listed */
/** @typedef {{ id: string, name: string, changed: number, stage: { w: number, h: number }, duration: number | null, export: { jobId: string, path: string, name: string, finishedAt: number } | null }} NewFilm */

/** How many are told at once: more than anyone goes through in one sitting. */
const MOST = 40;
/** The videos every site takes. */
const PLAYED = new Set(['h264', 'hevc']);

/** Whether an export is the whole film as one video a site takes: not a clip, a stretch, or one with a see-through picture. @param {ExportJob} job */
function wholeFilm(job) {
  const ask = /** @type {any} */ (job.ask ?? {});
  return job.kind === 'video' && job.status === 'done' && !ask.clip && !ask.range && !ask.ranges && PLAYED.has(ask.codec ?? 'h264');
}

/**
 * @param {number} since ms
 * @param {{ projects: Listed[], exportsOf: (project: Listed) => Promise<ExportJob[]> }} from
 * @returns {Promise<NewFilm[]>} newest first
 */
export async function newFilms(since, { projects, exportsOf }) {
  const dated = await Promise.all(projects.filter((p) => !p.missing).map(async (project) => {
    const info = await stat(join(project.path, FILM_FILE)).catch(() => null);
    return info?.isFile() && info.mtimeMs > since ? { project, changed: Math.round(info.mtimeMs) } : null;
  }));
  const changed = dated.filter((d) => d !== null).sort((a, b) => b.changed - a.changed);
  /** @type {NewFilm[]} */
  const films = [];
  for (const { project, changed: at } of changed) {
    if (films.length >= MOST) break;
    const text = await readFile(join(project.path, FILM_FILE), 'utf8').catch(() => '');
    const { doc } = readFilmFile(text);
    if (!doc?.tracks.some((/** @type {{ hidden?: boolean, clips: unknown[] }} */ t) => !t.hidden && t.clips.length)) continue;
    const jobs = (await exportsOf(project).catch(() => [])).filter(wholeFilm);
    /* the newest made of the film as it is now, its file still there */
    const made = jobs.length ? (await exportedVideos(project.path, jobs).catch(() => [])).find((v) => !v.stale) : undefined;
    const job = made && jobs.find((j) => j.id === made.id);
    films.push({
      id: project.id, name: project.name, changed: at, stage: { w: doc.stage.w, h: doc.stage.h }, duration: project.duration ?? null,
      export: job ? { jobId: job.id, path: job.outputs[0], name: job.name, finishedAt: job.finishedAt ?? 0 } : null,
    });
  }
  return films;
}
