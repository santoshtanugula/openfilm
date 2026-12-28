/**
 * What was made while the person was away (lib/new-films): the films one over another as a hand of cards, the front one
 * playing. Thrown to the right (or Post it, →) it is to be posted: its video is made at once if there is none of the
 * film as it is now, and waits under Ready to post. To the left (Skip, ←) it goes from here, and stays in its
 * project. Z takes the last answer back.
 *
 * Posting itself is the composer's, from Ready to post: where, the words, and the last press, which each site leaves
 * to the person.
 */
import * as React from 'react';
import { ArrowLeft, Check, Loader2, Pause, Play, RotateCcw, Scissors, Send, Undo2, Volume2, VolumeX, X } from 'lucide-react';
import { useLanguage } from '@/i18n';
import { newFilmsWords } from '@/i18n/new-films';
import type { CommunityProfile } from '@/lib/community-share';
import { studioHost } from '@/lib/host';
import { openProject } from '@/lib/navigate';
import type { NewFilm, ToPost } from '@/lib/new-films';
import { change, makeVideo, stopVideo, useNewFilms, useSeen, videoJob, type VideoJob } from '@/lib/new-films-store';
import { FrontContext } from '@/lib/page-front';
import { closePlugins, openPlugins, usePluginsWindow } from '@/lib/plugins-window';
import { posterUrl } from '@/lib/projects-page';
import { usePart, type PreviewRemote } from '@/studio/parts';
import { ProjectPoster } from '../../ProjectPoster';
import { isTypingTarget } from '../../typing-target';
import { CreatorStudio } from '../CreatorStudio';
import { go } from './Library';
import styles from './NewFilms.module.css';

const MUTED = 'openfilm.new-films.muted';
/* how far a card is taken, or how fast it is let go, for it to be an answer */
const THROW_PX = 120;
const THROW_SPEED = 0.6;
const LEAVE_MS = 260;

const clock = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const poster = (id: string, changed: number) => ({ id, poster: posterUrl({ id, openedAt: changed }) });

export function NewFilms({ profile, ready }: { profile: CommunityProfile | null; ready: boolean }) {
  const films = useNewFilms();
  const { post } = useSeen();
  return (
    <CreatorStudio section="overview" social="new" profile={profile} full>
      <div className={styles.sky} data-new-films={ready ? 'ready' : 'deck'}>
        {ready ? <Ready post={post} more={films?.length ?? 0} />
          : films ? <Deck films={films} post={post} /> : <Loader2 className={`${styles.wait} animate-spin`} size={20} aria-hidden />}
      </div>
    </CreatorStudio>
  );
}

/* ── the deck ── */

type Said = 'skip' | 'post';
interface Answer { film: NewFilm; said: Said; seenBefore: number | undefined; postBefore: ToPost | undefined }

function Deck({ films, post }: { films: NewFilm[]; post: ToPost[] }) {
  const s = newFilmsWords(useLanguage());
  const front = React.useContext(FrontContext);
  const [answers, setAnswers] = React.useState<Answer[]>([]);
  const [leaving, setLeaving] = React.useState<Said | null>(null);
  /* the order they came in: one finished while the person is at it goes under the others, one taken back on top */
  const order = React.useRef<string[]>([]);
  for (const f of films) if (!order.current.includes(f.id)) order.current.push(f.id);
  const hand = [...films].sort((a, b) => order.current.indexOf(a.id) - order.current.indexOf(b.id));
  const film = hand[0];

  const answer = (said: Said) => {
    if (!film || leaving) return;
    const done = () => {
      setLeaving(null);
      let before: Pick<Answer, 'seenBefore' | 'postBefore'> = { seenBefore: undefined, postBefore: undefined };
      change((now) => {
        before = { seenBefore: now.seen[film.id], postBefore: now.post.find((p) => p.projectId === film.id) };
        const rest = said === 'post' ? now.post.filter((p) => p.projectId !== film.id) : now.post;
        return {
          ...now, seen: { ...now.seen, [film.id]: Date.now() },
          post: said === 'post' ? [...rest, { projectId: film.id, name: film.name, stage: film.stage, jobId: film.export?.jobId ?? null, own: !film.export, at: Date.now() }] : rest,
        };
      });
      setAnswers((all) => [...all, { film, said, ...before }]);
      if (said === 'post' && !film.export) void startVideo(film.id);
    };
    if (calm()) { done(); return; }
    setLeaving(said);
    window.setTimeout(done, LEAVE_MS);
  };
  const undo = () => {
    const last = answers.at(-1);
    if (!last || leaving) return;
    const { film: back, seenBefore, postBefore, said } = last;
    if (said === 'post') {
      const now = post.find((p) => p.projectId === back.id);
      if (now?.own && now.jobId) void stopVideo(back.id, now.jobId);
    }
    change((now) => {
      const { [back.id]: _, ...seen } = now.seen;
      const rest = now.post.filter((p) => p.projectId !== back.id);
      return { ...now, seen: seenBefore === undefined ? seen : { ...seen, [back.id]: seenBefore }, post: said === 'post' ? (postBefore ? [...rest, postBefore] : rest) : now.post };
    });
    setAnswers((all) => all.slice(0, -1));
  };

  const keys = React.useRef({ answer, undo });
  keys.current = { answer, undo };
  React.useEffect(() => {
    if (!front) return undefined;
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented || isTypingTarget(e.target)) return;
      if (e.key === 'ArrowRight') keys.current.answer('post');
      else if (e.key === 'ArrowLeft') keys.current.answer('skip');
      else if (e.key === 'z' || e.key === 'Z') keys.current.undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [front]);

  const total = answers.length + hand.length;
  const chosen = post.length;
  const undoButton = answers.length > 0 && <button type="button" className={styles.quiet} onClick={undo} data-new-films-undo=""><Undo2 size={15} aria-hidden />{s('undo')}</button>;
  /* the last one answered: on to those to post, or that is all */
  if (!film) {
    if (!answers.length && chosen) return <Ready post={post} more={0} />;
    if (answers.some((a) => a.said === 'post')) return <Ready post={post} more={0} undo={undoButton} />;
    return (
      <div className={styles.nothing}>
        <h1>{s(answers.length ? 'allSkipped' : 'emptyTitle')}</h1>
        <p>{s(answers.length ? 'allSkippedHint' : 'emptyHint')}</p>
        {undoButton}
      </div>
    );
  }
  return (
    <>
      <header className={styles.head}>
        <Clock />
        <h1>{total === 1 ? s('one') : s('many', { n: total })}</h1>
      </header>
      <div className={styles.table} role="group" aria-label={s('title')}>
        {hand.slice(1, 3).reverse().map((f) => (
          <div key={f.id} className={styles.card} data-under={hand.indexOf(f)} style={shape(film)} aria-hidden><ProjectPoster project={poster(f.id, f.changed)} plain /></div>
        ))}
        <Card key={film.id} film={film} place={total > 1 ? s('place', { i: answers.length + 1, n: total }) : null} leaving={leaving} onAnswer={answer} />
      </div>
      <div className={styles.answers}>
        <button type="button" className={styles.skip} onClick={() => answer('skip')} data-new-films-skip=""><kbd aria-hidden>←</kbd>{s('skip')}</button>
        <button type="button" className={styles.post} onClick={() => answer('post')} data-new-films-post="">{s('post')}<kbd aria-hidden>→</kbd></button>
      </div>
      <div className={styles.foot}>
        {undoButton}
        {chosen > 0 && <button type="button" className={styles.quiet} onClick={() => go('new', 'ready')} data-new-films-ready=""><Send size={14} aria-hidden />{s('toPost', { n: chosen })}</button>}
      </div>
    </>
  );
}

const shape = (f: { stage: { w: number; h: number } }) => ({ '--shape': f.stage.w / f.stage.h }) as React.CSSProperties;

/** The time now, as large as a clock by the bed. */
function Clock() {
  const language = useLanguage();
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 5000);
    return () => window.clearInterval(timer);
  }, []);
  const parts = new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).formatToParts(now);
  return <time className={styles.clock}>{parts.filter((p) => p.type === 'hour' || p.type === 'minute' || p.type === 'literal' && p.value.trim()).map((p) => p.value).join('')}</time>;
}

/** The front card: the film playing, taken by the hand to either side. */
function Card({ film, place, leaving, onAnswer }: { film: NewFilm; place: string | null; leaving: Said | null; onAnswer: (said: Said) => void }) {
  const language = useLanguage();
  const s = newFilmsWords(language);
  const front = React.useContext(FrontContext);
  const VersionPreview = usePart('history.preview');
  const remote = React.useRef<PreviewRemote>(null);
  const [state, setState] = React.useState({ playing: false, time: 0, duration: 0, failed: false });
  const [muted, setMuted] = React.useState(() => localStorage.getItem(MUTED) === '1');
  const started = React.useRef(false);
  const card = React.useRef<HTMLDivElement>(null);
  const hold = React.useRef<{ x: number; y: number; at: number; moved: boolean } | null>(null);

  const toggle = () => {
    if (!state.duration || state.failed) return;
    if (!state.playing && state.time >= state.duration - 0.05) remote.current?.seek(0);
    remote.current?.toggle();
  };
  const loaded = state.duration > 0 && !state.failed;
  React.useEffect(() => {
    if (!loaded || started.current) return;
    started.current = true;
    remote.current?.mute(muted);
    if (!calm() && front) remote.current?.toggle();
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  /* one that is leaving, or whose window is put behind another, goes quiet */
  const quiet = leaving !== null || !front;
  const now = React.useRef(state);
  now.current = state;
  React.useEffect(() => { if (quiet && now.current.playing) remote.current?.toggle(); }, [quiet]);
  const keys = React.useRef(toggle);
  keys.current = toggle;
  React.useEffect(() => {
    if (!front) return undefined;
    const press = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented || isTypingTarget(e.target) || (e.target as Element | null)?.closest?.('button, a, [role="button"]')) return;
      e.preventDefault();
      keys.current();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [front]);

  /* the card follows the hand without a render: a film is playing on it */
  const put = (dx: number) => {
    card.current?.style.setProperty('--dx', `${dx}px`);
    card.current?.style.setProperty('--pull-yes', String(Math.min(1, Math.max(0, dx / THROW_PX))));
    card.current?.style.setProperty('--pull-no', String(Math.min(1, Math.max(0, -dx / THROW_PX))));
  };
  const end = (e: React.PointerEvent, thrown: boolean) => {
    const held = hold.current;
    hold.current = null;
    card.current?.removeAttribute('data-held');
    if (!held) return;
    const dx = e.clientX - held.x;
    const speed = dx / Math.max(1, performance.now() - held.at);
    if (thrown && held.moved && (Math.abs(dx) > THROW_PX || Math.abs(dx) > 30 && Math.abs(speed) > THROW_SPEED)) { onAnswer(dx > 0 ? 'post' : 'skip'); return; }
    put(0);
    if (thrown && !held.moved) toggle();
  };
  const when = new Intl.DateTimeFormat(language, { ...(Date.now() - film.changed > 20 * 3_600_000 ? { weekday: 'long' as const } : {}), hour: 'numeric', minute: '2-digit' }).format(film.changed);
  const length = state.duration || film.duration;
  const mute = () => {
    localStorage.setItem(MUTED, muted ? '0' : '1');
    remote.current?.mute(!muted);
    setMuted(!muted);
  };
  return (
    <div ref={card} className={styles.card} style={shape(film)} data-front="" data-leaving={leaving ?? undefined} data-new-film={film.id} data-playing={state.playing || undefined}>
      <ProjectPoster project={poster(film.id, film.changed)} plain />
      {VersionPreview && !state.failed && <div className={styles.picture} data-shown={loaded || undefined}><VersionPreview projectId={film.id} commit={null} remote={remote} onPlaying={setState} /></div>}
      {/* over the film's own page, which would take the pointer */}
      <div className={styles.hand}
        onPointerDown={(e) => {
          if (e.button !== 0 || leaving) return;
          hold.current = { x: e.clientX, y: e.clientY, at: performance.now(), moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const held = hold.current;
          if (!held) return;
          if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 6) return;
          held.moved = true;
          card.current?.setAttribute('data-held', '');
          put(e.clientX - held.x);
        }}
        onPointerUp={(e) => end(e, true)} onPointerCancel={(e) => end(e, false)} />
      <span className={`${styles.stamp} ${styles.yes}`} aria-hidden><Send size={18} />{s('post')}</span>
      <span className={`${styles.stamp} ${styles.no}`} aria-hidden><X size={20} />{s('skip')}</span>
      <div className={styles.tools}>
        <button type="button" onClick={() => { closePlugins(); openProject(film.id); }} title={s('edit')} aria-label={s('edit')} data-new-films-edit=""><Scissors size={16} aria-hidden /></button>
        <button type="button" onClick={mute} title={s(muted ? 'unmute' : 'mute')} aria-label={s(muted ? 'unmute' : 'mute')} aria-pressed={muted}>{muted ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}</button>
      </div>
      <button type="button" className={styles.play} onClick={toggle} disabled={!loaded} aria-label={s(state.playing ? 'pause' : 'play')} data-new-films-play="">
        {state.playing ? <Pause size={26} fill="currentColor" strokeWidth={0} aria-hidden /> : <Play size={28} fill="currentColor" strokeWidth={0} aria-hidden />}
      </button>
      <div className={styles.about}>
        {state.failed && <p role="alert">{s('unplayable')}</p>}
        <h2 aria-live="polite">{film.name}</h2>
        <p>{[s('finished', { when }), place].filter(Boolean).join(' · ')}{length ? <span>{loaded ? `${clock(state.time)} / ${clock(length)}` : clock(length)}</span> : null}</p>
        <i style={{ transform: `scaleX(${state.duration ? Math.min(1, state.time / state.duration) : 0})` }} />
      </div>
    </div>
  );
}

/* ── those to post ── */

const asPost = (projectId: string, patch: Partial<ToPost>) => change((now) => ({ ...now, post: now.post.map((p) => (p.projectId === projectId ? { ...p, ...patch } : p)) }));
/** A film's video begun, and followed by its row; taken back before it had begun, stopped at once. */
async function startVideo(projectId: string) {
  asPost(projectId, { jobId: null, own: true, at: Date.now() });
  try {
    const jobId = await makeVideo(projectId);
    let wanted = false;
    change((now) => {
      wanted = now.post.some((p) => p.projectId === projectId && p.jobId === null);
      return wanted ? { ...now, post: now.post.map((p) => (p.projectId === projectId ? { ...p, jobId } : p)) } : now;
    });
    if (!wanted) void stopVideo(projectId, jobId);
  } catch { asPost(projectId, { at: 0 }); }
}
/* an export not answered for in this long never began (the window closed on it) */
const BEGIN_MS = 20_000;

function Ready({ post, more, undo }: { post: ToPost[]; more: number; undo?: React.ReactNode }) {
  const s = newFilmsWords(useLanguage());
  if (!post.length) return <div className={styles.nothing}><h1>{s('emptyTitle')}</h1><p>{s('emptyHint')}</p>{more > 0 && <button type="button" className={styles.quiet} onClick={() => go('new')}><ArrowLeft size={15} aria-hidden />{s('back')}</button>}</div>;
  return (
    <div className={styles.ready} data-new-films-list="">
      <header><h1>{s('readyTitle')}</h1><p>{s('readyHint')}</p></header>
      <ul>{post.map((p) => <Row key={p.projectId} item={p} />)}</ul>
      <div className={styles.foot}>
        {more > 0 && <button type="button" className={styles.quiet} onClick={() => go('new')}><ArrowLeft size={15} aria-hidden />{s('back')}</button>}
        {undo}
      </div>
    </div>
  );
}

function Row({ item }: { item: ToPost }) {
  const s = newFilmsWords(useLanguage());
  const [job, setJob] = React.useState<VideoJob | null | undefined>(undefined);
  const [gone, setGone] = React.useState(false);
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  const { projectId, jobId } = item;
  React.useEffect(() => {
    setJob(undefined);
    setGone(false);
    let live = true;
    let timer: number | undefined;
    const read = async () => {
      if (!jobId) { tick(); timer = window.setTimeout(() => void read(), 2000); return; }
      const next = await videoJob(projectId, jobId).catch(() => undefined);
      if (!live) return;
      if (next !== undefined) setJob(next);
      if (next === undefined || next?.status === 'waiting' || next?.status === 'running') timer = window.setTimeout(() => void read(), 1000);
    };
    void read();
    return () => { live = false; window.clearTimeout(timer); };
  }, [projectId, jobId]);
  const done = job?.status === 'done' && !gone;
  const failed = gone || (jobId ? job === null || job?.status === 'failed' || job?.status === 'cancelled' : Date.now() - item.at > BEGIN_MS);
  const share = done ? 1 : job?.progress ?? 0;
  const drop = () => change((now) => ({ ...now, post: now.post.filter((p) => p.projectId !== projectId) }));
  const choose = async () => {
    const path = job?.outputs[0];
    if (!job || !path) return;
    try {
      await studioHost!.social!.fromExport({ projectId, jobId: job.id, path, name: job.name, finishedAt: job.finishedAt ?? 0 });
      drop();
    } catch { setGone(true); }
  };
  return (
    <li data-new-films-row={failed ? 'failed' : done ? 'done' : 'making'}>
      <span className={styles.thumb}><ProjectPoster project={poster(projectId, item.at)} plain /></span>
      <span className={styles.words}>
        <b>{item.name}</b>
        <small role="status">{failed ? s(gone ? 'gone' : 'failed') : done ? <><Check size={13} aria-hidden />{s('made')}</> : job?.status === 'running' ? s('making', { n: Math.floor(share * 100) }) : s('waiting')}</small>
        {!failed && !done && <i className={styles.bar}><i style={{ transform: `scaleX(${share})` }} /></i>}
      </span>
      {failed ? <button type="button" className={styles.quiet} onClick={() => void startVideo(projectId)} data-new-films-again=""><RotateCcw size={14} aria-hidden />{s('again')}</button>
        : <button type="button" className={styles.post} disabled={!done} onClick={() => void choose()} data-new-films-choose="">{s('choose')}</button>}
      <button type="button" className={styles.drop} aria-label={s('remove', { name: item.name })} title={s('remove', { name: item.name })}
        onClick={() => { if (item.own && jobId && !done) void stopVideo(projectId, jobId); drop(); }}><X size={15} aria-hidden /></button>
    </li>
  );
}

/* ── in the sidebar ── */

/** The films waiting, or those said to be posted, above the account in the sidebar: a press opens them. */
export function NewFilmsNotice() {
  const place = usePluginsWindow();
  const shown = place.open && place.line === 'studio' && Boolean(place.sub?.startsWith('social:new'));
  const s = newFilmsWords(useLanguage());
  const films = useNewFilms() ?? [];
  const { post } = useSeen();
  if (shown || !films.length && !post.length) return null;
  const n = films.length;
  const title = n ? s(n === 1 ? 'noticeOne' : 'noticeMany', { n }) : s('toPost', { n: post.length });
  const pictures = n ? films.map((f) => poster(f.id, f.changed)) : post.map((p) => poster(p.projectId, p.at));
  return (
    <section className={styles.notice} data-new-films-notice={n ? 'new' : 'post'} aria-label={title}>
      <button type="button" className={styles.open} onClick={() => openPlugins({ line: 'studio', sub: n ? 'social:new' : 'social:new:ready' })}>
        <span className={styles.fan} aria-hidden>{pictures.slice(0, 3).reverse().map((p) => <span key={p.id}><ProjectPoster project={p} plain /></span>)}</span>
        <span className={styles.words}><b>{title}</b><small>{s(n ? 'noticeHint' : 'toPostHint')}</small></span>
      </button>
      {n > 0 && <button type="button" className={styles.drop} aria-label={s('putAway')} title={s('putAway')}
        onClick={() => change((now) => ({ ...now, seen: { ...now.seen, ...Object.fromEntries(films.map((f) => [f.id, Date.now()])) } }))}><X size={13} aria-hidden /></button>}
    </section>
  );
}
