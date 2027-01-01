/**
 * What was made while the person was away (lib/new-films): the films one over another as a hand of cards, the front one
 * playing. Thrown to the left (or Skip, ←) a film goes from here, and stays in its project as it is; Z takes that back.
 * Opened in the editor it has been seen, and goes from here too.
 */
import * as React from 'react';
import { Loader2, Pause, Play, Undo2, Volume2, VolumeX, X } from 'lucide-react';
import { useLanguage } from '@/i18n';
import { newFilmsWords } from '@/i18n/new-films';
import type { CommunityProfile } from '@/lib/community-share';
import { openProject } from '@/lib/navigate';
import { dealt, type FilmPage, type NewFilm } from '@/lib/new-films';
import { skipFilm, useNewFilms } from '@/lib/new-films-store';
import { FrontContext } from '@/lib/page-front';
import { closePlugins, openPlugins, usePluginsWindow } from '@/lib/plugins-window';
import { posterUrl } from '@/lib/projects-page';
import { usePart, type PreviewRemote } from '@/studio/parts';
import { ProjectPoster } from '../../ProjectPoster';
import { isTypingTarget } from '../../typing-target';
import { CreatorStudio } from '../CreatorStudio';
import styles from './NewFilms.module.css';

const MUTED = 'openfilm.new-films.muted';
const PUT_AWAY = 'openfilm.new-films.put-away';
/* how far a card is taken, or how fast it is let go, for it to be skipped */
const THROW_PX = 120;
const THROW_SPEED = 0.6;
const LEAVE_MS = 260;

const clock = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const poster = (id: string, changed: number) => ({ id, poster: posterUrl({ id, openedAt: changed }) });
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* kept for this window alone */ } };

export function NewFilms({ profile }: { profile: CommunityProfile | null }) {
  const page = useNewFilms();
  return (
    <CreatorStudio section="overview" social="new" profile={profile} full>
      <div className={styles.sky} data-new-films="">
        {page ? <Deck page={page} /> : <Loader2 className={`${styles.wait} animate-spin`} size={20} aria-hidden />}
      </div>
    </CreatorStudio>
  );
}

/* ── the deck ── */

function Deck({ page: { films, more } }: { page: FilmPage }) {
  const s = newFilmsWords(useLanguage());
  const front = React.useContext(FrontContext);
  const [skipped, setSkipped] = React.useState<{ id: string; undo: () => void }[]>([]);
  const [leaving, setLeaving] = React.useState<string | null>(null);
  const order = React.useRef<string[]>([]);
  order.current = dealt(order.current, films);
  const hand = [...films].sort((a, b) => order.current.indexOf(a.id) - order.current.indexOf(b.id));
  const film = hand[0];

  const skip = () => {
    if (!film || leaving) return;
    const done = () => {
      setLeaving(null);
      const undo = skipFilm(film);
      setSkipped((all) => [...all, { id: film.id, undo }]);
    };
    if (calm()) { done(); return; }
    setLeaving(film.id);
    window.setTimeout(done, LEAVE_MS);
  };
  const undo = () => {
    const last = skipped.at(-1);
    if (!last || leaving) return;
    /* back on top */
    order.current = [last.id, ...order.current.filter((id) => id !== last.id)];
    last.undo();
    setSkipped((all) => all.slice(0, -1));
  };
  const edit = () => { if (film && !leaving) { closePlugins(); openProject(film.id); } };

  const keys = React.useRef({ skip, undo });
  keys.current = { skip, undo };
  React.useEffect(() => {
    if (!front) return undefined;
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented || isTypingTarget(e.target)) return;
      if (e.key === 'ArrowLeft') keys.current.skip();
      else if (e.key === 'z' || e.key === 'Z') keys.current.undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [front]);

  const undoButton = skipped.length > 0 && <button type="button" className={styles.quiet} onClick={undo} data-new-films-undo=""><Undo2 size={15} aria-hidden />{s('undo')}</button>;
  if (!film) {
    return (
      <div className={styles.nothing}>
        <h1>{s(skipped.length ? 'allSkipped' : 'emptyTitle')}</h1>
        <p>{s(skipped.length ? 'allSkippedHint' : 'emptyHint')}</p>
        {undoButton}
      </div>
    );
  }
  const count = skipped.length + hand.length;
  const total = `${count}${more ? '+' : ''}`;
  return (
    <>
      <header className={styles.head}>
        <Clock />
        <h1>{total === '1' ? s('one') : s('many', { n: total })}</h1>
      </header>
      <div className={styles.table} role="group" aria-label={s('title')}>
        {hand.slice(1, 3).reverse().map((f) => (
          <div key={f.id} className={styles.card} data-under={hand.indexOf(f)} style={shape(film)} aria-hidden><ProjectPoster project={poster(f.id, f.changed)} plain /></div>
        ))}
        <Card key={`${film.id} ${film.changed}`} film={film} place={total === '1' ? null : s('place', { i: skipped.length + 1, n: total })} leaving={leaving === film.id} onSkip={skip} />
      </div>
      <div className={styles.answers}>
        <button type="button" className={styles.skip} onClick={skip} data-new-films-skip=""><kbd aria-hidden>←</kbd>{s('skip')}</button>
        <button type="button" className={styles.edit} onClick={edit} data-new-films-edit="">{s('edit')}</button>
      </div>
      <div className={styles.foot}>{undoButton}</div>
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

/** The front card: the film playing, taken by the hand to the left to skip it. */
function Card({ film, place, leaving, onSkip }: { film: NewFilm; place: string | null; leaving: boolean; onSkip: () => void }) {
  const language = useLanguage();
  const s = newFilmsWords(language);
  const front = React.useContext(FrontContext);
  const VersionPreview = usePart('history.preview');
  const remote = React.useRef<PreviewRemote>(null);
  const [state, setState] = React.useState({ playing: false, time: 0, duration: 0, failed: false });
  const [muted, setMuted] = React.useState(() => read(MUTED) === '1');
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
  const quiet = leaving || !front;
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

  /* the card follows the hand without a render, a little of the way to the right: a film is playing on it */
  const put = (dx: number) => {
    card.current?.style.setProperty('--dx', `${dx > 0 ? dx / 5 : dx}px`);
    card.current?.style.setProperty('--pull-no', String(Math.min(1, Math.max(0, -dx / THROW_PX))));
  };
  const end = (e: React.PointerEvent, thrown: boolean) => {
    const held = hold.current;
    hold.current = null;
    card.current?.removeAttribute('data-held');
    if (!held) return;
    const dx = e.clientX - held.x;
    const speed = dx / Math.max(1, performance.now() - held.at);
    if (thrown && held.moved && (dx < -THROW_PX || dx < -30 && speed < -THROW_SPEED)) { onSkip(); return; }
    put(0);
    if (thrown && !held.moved) toggle();
  };
  const when = new Intl.DateTimeFormat(language, { ...(Date.now() - film.changed > 20 * 3_600_000 ? { weekday: 'long' as const } : {}), hour: 'numeric', minute: '2-digit' }).format(film.changed);
  const length = state.duration || film.duration;
  const mute = () => {
    keep(MUTED, muted ? '0' : '1');
    remote.current?.mute(!muted);
    setMuted(!muted);
  };
  return (
    <div ref={card} className={styles.card} style={shape(film)} data-front="" data-leaving={leaving || undefined} data-new-film={film.id} data-playing={state.playing || undefined}>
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
      <span className={`${styles.stamp} ${styles.no}`} aria-hidden><X size={20} />{s('skip')}</span>
      <div className={styles.tools}>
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

/* ── in the sidebar ── */

/** How many films wait, above the account in the sidebar: a press opens them. Put away, it is back with the next one;
 * the films stay in New films. */
export function NewFilmsNotice() {
  const place = usePluginsWindow();
  const s = newFilmsWords(useLanguage());
  const { films, more } = useNewFilms() ?? { films: [], more: false };
  const [away, setAway] = React.useState(() => Number(read(PUT_AWAY)) || 0);
  const newest = Math.max(0, ...films.map((f) => f.changed));
  const shown = place.open && place.line === 'studio' && Boolean(place.sub?.startsWith('social:new'));
  if (shown || newest <= away) return null;
  const title = films.length === 1 && !more ? s('noticeOne') : s('noticeMany', { n: `${films.length}${more ? '+' : ''}` });
  return (
    <section className={styles.notice} data-new-films-notice="" aria-label={title}>
      <button type="button" className={styles.open} onClick={() => openPlugins({ line: 'studio', sub: 'social:new' })}>
        <span className={styles.fan} aria-hidden>{films.slice(0, 3).reverse().map((f) => <span key={f.id}><ProjectPoster project={poster(f.id, f.changed)} plain /></span>)}</span>
        <span className={styles.words}><b>{title}</b><small>{s('noticeHint')}</small></span>
      </button>
      <button type="button" className={styles.drop} aria-label={s('putAway')} title={s('putAway')}
        onClick={() => { keep(PUT_AWAY, String(newest)); setAway(newest); }}><X size={13} aria-hidden /></button>
    </section>
  );
}
