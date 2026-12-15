import { useState } from 'react';
import { useCommunityFavorites } from '../api/public';
import { ButtonLink } from '../components/Button';
import { Logo } from '../components/Logo';
import { MovieCard } from '../components/MovieCard';
import { MovieQuickView } from '../components/MovieQuickView';
import styles from './LandingPage.module.css';

const FEATURES = [
  {
    title: 'One list, not ten',
    text: 'Sticky notes, chats and open tabs become one watchlist. Friends can add to it too.',
  },
  {
    title: 'Pick in a minute',
    text: 'Say who you’re watching with, the mood and the time you have. Get three good options, not forty minutes of scrolling.',
  },
  {
    title: 'Share with your circles',
    text: 'Loved a movie? Rate it and send it to the right people: sci-fi to the office, silly comedies to old friends.',
  },
  {
    title: 'Easy on the eyes',
    text: 'Big type, strong contrast and full keyboard support. Made for a laptop screen and a relaxed evening.',
  },
] as const;

function Rating({ average, count }: { average: number; count: number }) {
  const reviews = count === 1 ? '1 review' : `${count} reviews`;
  return (
    <span className={styles.rating}>
      <span aria-hidden="true">★ {average.toFixed(1)}</span>
      <span className="visually-hidden">
        Average rating {average.toFixed(1)} out of 5 from {reviews}
      </span>
    </span>
  );
}

function CommunityFavorites() {
  const { data: movies, isPending, isError } = useCommunityFavorites(8);
  const [openMovieId, setOpenMovieId] = useState<number | null>(null);

  if (isPending) return <p role="status">Loading favorites…</p>;
  if (isError) return <p>Favorites are taking a break. Please check back soon.</p>;
  if (movies.length === 0) return <p>No ratings yet. Be the first to share a favorite.</p>;

  return (
    <>
      <ul className={styles.grid}>
        {movies.map((movie) => (
          <li key={movie.tmdbId}>
            <MovieCard
              title={movie.title}
              releaseYear={movie.releaseYear}
              genres={movie.genres}
              posterPath={movie.posterPath}
              aside={<Rating average={movie.averageRating} count={movie.reviewCount} />}
              onQuickView={() => {
                setOpenMovieId(movie.tmdbId);
              }}
            >
              <p className={styles.reviewCount} aria-hidden="true">
                {movie.reviewCount === 1 ? '1 review' : `${movie.reviewCount} reviews`}
              </p>
            </MovieCard>
          </li>
        ))}
      </ul>
      <MovieQuickView
        tmdbId={openMovieId}
        onClose={() => {
          setOpenMovieId(null);
        }}
      />
    </>
  );
}

export function LandingPage() {
  return (
    <>
      <title>Movie Night · Stop scrolling, start watching</title>
      <section className={styles.hero} aria-labelledby="landing-title">
        <h1 id="landing-title" className="visually-hidden">
          Movie Night
        </h1>
        <Logo />
        <p className={styles.tagline}>Stop scrolling, start watching.</p>
        <div className={styles.pitchRow}>
          <p className={styles.pitch}>
            A shared movie watchlist for you, your partner and your friends. Keep every “we should
            watch that” in one place, pick tonight’s film in a minute and pass the good ones on.
          </p>
          <ButtonLink to="/login" variant="accent">
            Log in
          </ButtonLink>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="features-title">
        <h2 id="features-title" className={styles.sectionTitle}>
          Why Movie Night
        </h2>
        <ul className={styles.features}>
          {FEATURES.map((feature) => (
            <li key={feature.title} className={styles.feature}>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="favorites-title">
        <h2 id="favorites-title" className={styles.sectionTitle}>
          Loved by our community
        </h2>
        <p className={styles.sectionIntro}>Average ratings from people on Movie Night.</p>
        <CommunityFavorites />
      </section>

      <section className={`${styles.section} ${styles.closing}`} aria-labelledby="closing-title">
        <h2 id="closing-title" className={styles.sectionTitle}>
          Ready for movie night?
        </h2>
        <p className={styles.sectionIntro}>Log in or create an account and start your list.</p>
        <ButtonLink to="/login">Log in</ButtonLink>
      </section>

      <footer className={styles.footer}>
        Movie data from <a href="https://www.themoviedb.org/">TMDB</a>. This product uses the TMDB
        API but is not endorsed or certified by TMDB.
      </footer>
    </>
  );
}
