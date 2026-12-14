import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useCircles, type Circle } from '../api/circles';
import { usePickMovies, type MoviePick, type PickResponse, type TimeLimit } from '../api/picks';
import { useCircleTags, useSetWatched, type Tag } from '../api/watchlist';
import { formatShortDate } from '../lib/dates';
import { posterUrl } from '../lib/posters';
import { Button } from './Button';
import { MovieQuickView } from './MovieQuickView';
import styles from './TonightPicker.module.css';

const TIME_OPTIONS: { value: TimeLimit; label: string; phrase: string }[] = [
  { value: 90, label: 'Under 1.5 h', phrase: 'under 1.5 hours' },
  { value: 120, label: 'Up to 2 h', phrase: 'up to 2 hours' },
  { value: null, label: 'Any length', phrase: '' },
];

function circleLabel(circle: Circle): string {
  return circle.kind === 'personal' ? 'Just me' : circle.name;
}

function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${String(rest)} min`;
  return rest === 0 ? `${String(hours)} h` : `${String(hours)} h ${String(rest)} min`;
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path
        d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}

function PickCard({
  pick,
  moodsChosen,
  saving,
  onWatched,
  onQuickView,
}: {
  pick: MoviePick;
  moodsChosen: boolean;
  saving: boolean;
  onWatched: () => void;
  onQuickView: () => void;
}) {
  const { item, matchedTags } = pick;
  const { movie } = item;
  const src = posterUrl(movie.posterPath);
  const titleId = useId();
  const meta = [
    movie.releaseYear,
    movie.runtimeMin ? formatRuntime(movie.runtimeMin) : null,
    movie.tmdbRating ? `★ ${movie.tmdbRating.toFixed(1)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <button
        type="button"
        className={styles.poster}
        aria-label={`Quick view: ${movie.title}`}
        data-pick={item.id}
        onClick={onQuickView}
      >
        {src ? <img src={src} alt="" /> : <span aria-hidden="true">{movie.title.charAt(0)}</span>}
        <span className={styles.overlay} aria-hidden="true">
          <EyeIcon />
        </span>
      </button>
      <div className={styles.cardBody}>
        <h4 id={titleId} className={styles.cardTitle}>
          {movie.title}
        </h4>
        {meta && <p className={styles.meta}>{meta}</p>}
        <ul className={styles.reasons} aria-label="Why this movie">
          {moodsChosen && (
            <li>
              {matchedTags.length > 0
                ? `Matches ${matchedTags.map((tag) => tag.label).join(', ')}`
                : 'A wildcard outside your mood'}
            </li>
          )}
          <li>
            In the list since {formatShortDate(item.addedAt)}
            {item.addedBy ? `, added by ${item.addedBy.name}` : ''}
          </li>
        </ul>
      </div>
      <div className={styles.cardActions}>
        <Button className={styles.small} disabled={saving} onClick={onWatched}>
          {saving ? 'Saving…' : 'We watched it'}
          <span className="visually-hidden">: {movie.title}</span>
        </Button>
      </div>
    </article>
  );
}

const CONJURE_MS = import.meta.env.MODE === 'test' ? 0 : 1800;

const SPELLS = [
  'Consulting the crystal ball…',
  'Shuffling the deck of ticket stubs…',
  'Asking the popcorn spirits…',
  'Reading the stars of your list…',
  'Sprinkling a little stardust…',
  'Whispering to the projector…',
];

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function WandIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" className={styles.wand}>
      <path
        d="M4 20 14.5 9.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        className={styles.sparkleBig}
        d="M17.5 2.5 18.6 5.4 21.5 6.5 18.6 7.6 17.5 10.5 16.4 7.6 13.5 6.5 16.4 5.4Z"
        fill="currentColor"
      />
      <path
        className={styles.sparkleSmall}
        d="M8 3 8.6 4.4 10 5 8.6 5.6 8 7 7.4 5.6 6 5 7.4 4.4Z"
        fill="currentColor"
      />
      <path
        className={styles.sparkleSmall}
        d="M20 13 20.5 14 21.5 14.5 20.5 15 20 16 19.5 15 18.5 14.5 19.5 14Z"
        fill="currentColor"
      />
    </svg>
  );
}

function Conjuring() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * SPELLS.length));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % SPELLS.length);
    }, 650);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className={styles.conjuring} aria-hidden="true">
      <span className={styles.star} style={{ top: '18%', left: '12%' }}>
        ✦
      </span>
      <span className={styles.star} style={{ top: '64%', left: '22%', animationDelay: '300ms' }}>
        ✧
      </span>
      <span className={styles.star} style={{ top: '28%', left: '80%', animationDelay: '150ms' }}>
        ✦
      </span>
      <span className={styles.star} style={{ top: '70%', left: '72%', animationDelay: '450ms' }}>
        ✧
      </span>
      <span className={styles.star} style={{ top: '12%', left: '52%', animationDelay: '600ms' }}>
        ✦
      </span>
      <p key={index} className={styles.spell}>
        {SPELLS[index]}
      </p>
    </div>
  );
}

function MoodMenu({
  tags,
  moods,
  onChange,
}: {
  tags: Tag[];
  moods: string[];
  onChange: (moods: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const labelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const chosen = tags.filter((tag) => moods.includes(tag.slug));
  const summary =
    chosen.length === 0
      ? 'Any mood'
      : chosen.length <= 2
        ? chosen.map((tag) => tag.label).join(', ')
        : `${chosen[0]?.label ?? ''} +${String(chosen.length - 1)}`;

  return (
    <div
      ref={rootRef}
      className={styles.field}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          buttonRef.current?.focus();
        }
      }}
    >
      <span id={labelId} className={styles.fieldLabel}>
        Mood
      </span>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        aria-labelledby={`${labelId} ${panelId}-value`}
        onClick={() => {
          setOpen((current) => !current);
        }}
      >
        <span id={`${panelId}-value`}>{summary}</span>
      </button>
      {open && (
        <div id={panelId} className={styles.panel}>
          <fieldset>
            <legend className="visually-hidden">Mood</legend>
            {tags.map((tag) => (
              <label key={tag.id} className={styles.option}>
                <input
                  type="checkbox"
                  checked={moods.includes(tag.slug)}
                  onChange={() => {
                    onChange(
                      moods.includes(tag.slug)
                        ? moods.filter((slug) => slug !== tag.slug)
                        : [...moods, tag.slug],
                    );
                  }}
                />
                <span>{tag.label}</span>
              </label>
            ))}
          </fieldset>
          <div className={styles.panelFooter}>
            <button
              type="button"
              className={styles.textButton}
              disabled={moods.length === 0}
              onClick={() => {
                onChange([]);
              }}
            >
              Clear
            </button>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => {
                setOpen(false);
                buttonRef.current?.focus();
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PickerForm({ circles }: { circles: Circle[] }) {
  const [circleId, setCircleId] = useState(circles[0]?.id ?? '');
  const [moods, setMoods] = useState<string[]>([]);
  const [time, setTime] = useState<TimeLimit>(null);
  const [shown, setShown] = useState<string[]>([]);
  const [result, setResult] = useState<PickResponse | null>(null);
  const [conjuring, setConjuring] = useState(false);
  const [failed, setFailed] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const focusPoster = useRef<string | null>(null);
  const [quickViewId, setQuickViewId] = useState<number | null>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const focusResults = useRef(false);

  const { data: tags = [] } = useCircleTags(circleId);
  const pickMovies = usePickMovies();
  const setWatched = useSetWatched(circleId);
  const circle = circles.find((candidate) => candidate.id === circleId);

  useEffect(() => {
    if (focusResults.current && result && !conjuring) {
      focusResults.current = false;
      resultsHeading.current?.focus();
    }
  }, [result, conjuring]);

  useEffect(() => {
    const target = focusPoster.current;
    if (!target) return;
    focusPoster.current = null;
    document.querySelector<HTMLElement>(`[data-pick="${target}"]`)?.focus();
  });

  const replaceWatched = async (watchedId: string) => {
    if (!result) return;
    const onScreen = result.picks.map((pick) => pick.item.id);
    const others = onScreen.filter((id) => id !== watchedId);
    const fetchOne = (exclude: string[]) =>
      pickMovies.mutateAsync({ circleId, moods, maxRuntime: time, exclude, count: 1 });

    let response = await fetchOne([...shown, watchedId]);
    let next = response.picks.find((pick) => !onScreen.includes(pick.item.id));
    if (!next) {
      response = await fetchOne([...onScreen]);
      next = response.picks.find((pick) => !onScreen.includes(pick.item.id));
    }

    const watchedTitle =
      result.picks.find((pick) => pick.item.id === watchedId)?.item.movie.title ?? 'That movie';
    setResult({
      unwatched: response.unwatched,
      fitting: response.fitting,
      picks: result.picks.flatMap((pick) =>
        pick.item.id !== watchedId ? [pick] : next ? [next] : [],
      ),
    });
    if (next) {
      setShown((current) => [...current, next.item.id]);
      focusPoster.current = next.item.id;
      setNotice(`${watchedTitle} marked as watched. New pick: ${next.item.movie.title}.`);
    } else {
      focusResults.current = others.length === 0;
      setNotice(`${watchedTitle} marked as watched. No more movies fit right now.`);
    }
  };

  const markWatched = (itemId: string) => {
    setSavingId(itemId);
    setWatched.mutate(
      { itemId, watched: true },
      {
        onSuccess: () => {
          void replaceWatched(itemId).finally(() => {
            setSavingId(null);
          });
        },
        onError: () => {
          setSavingId(null);
        },
      },
    );
  };

  const resetResults = () => {
    setShown([]);
    setResult(null);
  };

  const run = async (options: { exclude: string[]; maxRuntime: TimeLimit }) => {
    setNotice('');
    setConjuring(true);
    setFailed(false);
    try {
      const [response] = await Promise.all([
        pickMovies.mutateAsync({
          circleId,
          moods,
          maxRuntime: options.maxRuntime,
          exclude: options.exclude,
        }),
        wait(prefersReducedMotion() ? Math.min(CONJURE_MS, 600) : CONJURE_MS),
      ]);
      focusResults.current = true;
      setResult(response);
      setShown([...options.exclude, ...response.picks.map((pick) => pick.item.id)]);
    } catch {
      setFailed(true);
    } finally {
      setConjuring(false);
    }
  };

  const timePhrase = TIME_OPTIONS.find((option) => option.value === time)?.phrase ?? '';
  const count = result?.picks.length ?? 0;

  return (
    <>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void run({ exclude: [], maxRuntime: time });
        }}
      >
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Who’s watching</span>
          <select
            className={styles.select}
            value={circleId}
            onChange={(event) => {
              setCircleId(event.target.value);
              setMoods([]);
              resetResults();
            }}
          >
            {circles.map((option) => (
              <option key={option.id} value={option.id}>
                {circleLabel(option)}
              </option>
            ))}
          </select>
        </label>

        <MoodMenu
          tags={tags}
          moods={moods}
          onChange={(next) => {
            setMoods(next);
            resetResults();
          }}
        />

        <label className={styles.field}>
          <span className={styles.fieldLabel}>Time</span>
          <select
            className={styles.select}
            value={time === null ? 'any' : String(time)}
            onChange={(event) => {
              const value = event.target.value;
              setTime(value === 'any' ? null : value === '90' ? 90 : 120);
              resetResults();
            }}
          >
            {TIME_OPTIONS.map((option) => (
              <option key={option.label} value={option.value ?? 'any'}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <button type="submit" className={styles.magic} disabled={conjuring || !circleId}>
          <WandIcon />
          {conjuring ? 'Conjuring…' : 'Pick for me'}
        </button>
      </form>

      <p className="visually-hidden" role="status">
        {notice ||
          (conjuring
            ? 'Picking movies for tonight…'
            : result && count > 0
              ? `${String(count)} picks for tonight.`
              : '')}
      </p>

      {failed && (
        <p role="alert" className={styles.problem}>
          The magic fizzled. We couldn’t pick movies right now, please try again.
        </p>
      )}

      {(conjuring || result) && (
        <div className={styles.stage} aria-busy={conjuring}>
          {result && (
            <section
              className={conjuring ? `${styles.results} ${styles.dimmed}` : styles.results}
              aria-labelledby="tonight-results"
            >
              {count > 0 ? (
                <>
                  <div className={styles.resultsHeader}>
                    <h3 id="tonight-results" ref={resultsHeading} tabIndex={-1}>
                      {count === 1 ? 'Your pick for tonight' : `${String(count)} picks for tonight`}
                    </h3>
                    <Button
                      variant="secondary"
                      disabled={conjuring}
                      onClick={() => {
                        void run({ exclude: shown, maxRuntime: time });
                      }}
                    >
                      Shuffle again
                    </Button>
                  </div>
                  <div className={styles.cards}>
                    {result.picks.map((pick) => (
                      <PickCard
                        key={pick.item.id}
                        pick={pick}
                        moodsChosen={moods.length > 0}
                        saving={savingId === pick.item.id}
                        onWatched={() => {
                          markWatched(pick.item.id);
                        }}
                        onQuickView={() => {
                          setQuickViewId(pick.item.movie.tmdbId);
                        }}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className={styles.empty}>
                  <h3 id="tonight-results" ref={resultsHeading} tabIndex={-1}>
                    {result.unwatched === 0
                      ? `Nothing left to watch in ${circle ? circleLabel(circle) : 'this list'}`
                      : `Nothing fits ${timePhrase}`}
                  </h3>
                  {result.unwatched === 0 ? (
                    <p>
                      <Link to={`/list?circle=${circleId}`}>Add movies to the list</Link> and come
                      back.
                    </p>
                  ) : (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setTime(null);
                        void run({ exclude: [], maxRuntime: null });
                      }}
                    >
                      Ignore the time limit
                    </Button>
                  )}
                </div>
              )}
            </section>
          )}
          {conjuring && <Conjuring />}
        </div>
      )}

      <MovieQuickView
        tmdbId={quickViewId}
        onClose={() => {
          setQuickViewId(null);
        }}
      />
    </>
  );
}

export function TonightPicker() {
  const { data: circles, isPending, isError } = useCircles();
  if (isPending) return <p role="status">Loading your circles…</p>;
  if (isError) return <p role="alert">We couldn’t load your circles. Please try again.</p>;
  return <PickerForm circles={circles} />;
}
