# Movie Night

[![CI](https://github.com/CyberPanCake3000/MovieNight/actions/workflows/ci.yml/badge.svg)](https://github.com/CyberPanCake3000/MovieNight/actions/workflows/ci.yml)

> Stop scrolling, start watching. A shared movie watchlist that picks tonight's film for you and lets you share the ones you rated with the right friends.

Built as a technical challenge for the Haufe Group team.

## The problem

Movies to watch end up scattered across sticky notes, a chat with a friend and a dozen browser tabs. Every movie night starts with forty minutes of scrolling. A movie you loved is hard to recommend to the right group of people. And the app has to be comfortable on a laptop for someone who doesn't see very well.

## What it does

- **Accounts.** Sign up with a name, an email and a password, and you start with your own private list. There is no email confirmation yet.
- **Watchlists per circle.** A circle is a group you watch with: your partner, the office film club, old school friends. Everyone in a circle shares one list. There is also a private "Just me" list.
- **Search and add.** Find a movie (TMDB metadata), tag it with a mood ("Cozy", "Mind-bending", or your own) and add it. Tags can be edited later.
- **Pick for me.** On the main page, choose who is watching, the mood and how much time you have. You get three explained picks ("Matches Cozy", "In the list since 8 Nov, added by Sam"). Shuffle never repeats what you've already seen. Mark one as watched and a fresh pick takes its place.
- **Rate and share.** After watching, give a movie 1 to 5 stars, add a few words and share it with any of your circles.
- **A feed that's actually yours.** The main page shows what's fresh in your lists and what friends shared with your circles.
- **Circles.** Create a circle, invite a friend by email, leave a circle. Ownership moves on when the owner leaves, and an empty circle is removed.

## Accessibility first

The app is designed for someone with poor eyesight using a laptop.

- Large base type (18px), [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) for body text, high-contrast palette, a thick, high-contrast focus ring.
- Everything works with the keyboard. Dialogs are native `<dialog>` elements with focus trapping and focus return.
- Focus is moved deliberately after actions: to the new picks heading, to the replacement movie, to the next row after a removal.
- Screen readers get live announcements ("Arrival marked as watched. New pick: Se7en.") and full names for icon buttons ("Quick view: Casablanca").
- Star ratings are real radio buttons, toggles use `aria-pressed`, form errors are linked with `aria-describedby`.
- `prefers-reduced-motion` turns off every animation, including the little magic in the picker.

## Tech stack

| Layer   | Choice                                                                          |
| ------- | ------------------------------------------------------------------------------- |
| API     | Node.js 22, TypeScript, Fastify 5, zod 4, Drizzle ORM, PostgreSQL 17            |
| Web     | React 19, Vite, React Router, CSS Modules with design tokens                    |
| Testing | Vitest, Testing Library, API integration tests against a real Postgres          |
| Tooling | npm workspaces, ESLint (strict type-checked + React Compiler rules), Prettier   |
| CI      | GitHub Actions: checks, integration tests, migrations, seed, schema drift check |

## Getting started

Requirements: Node.js 22.12+ and Docker.

```bash
cp .env.example .env   # optional: add a TMDB read token, see below
npm install
npm run db:reset       # start Postgres in Docker, run migrations, load demo data
npm run dev:api        # API on http://localhost:4000
npm run dev:web        # web app on http://localhost:5173
```

Check the API: `curl localhost:4000/health` returns `{"status":"ok","database":"up"}`.

**Demo data.** `npm run db:seed` creates five demo users with personal lists, three shared circles, watchlists and reviews. Demo login details are sent separately, not stored in the repository. Re-running the seed resets the data and signs everyone out.

**Movie data.** With `TMDB_READ_TOKEN` set in `.env`, search uses the live TMDB API. Without it, the API falls back to a bundled catalog, so the app runs fully offline and in CI.

## Quality checks

```bash
npm run check              # typecheck, lint, format check, unit and component tests
npm run test:integration   # API tests against a throwaway Postgres database (needs npm run db:up)
```

CI runs both on every push and pull request, then applies the migrations and seed to a fresh database and fails if the Drizzle schema and the committed migrations have drifted apart.

## Deployment

The whole AWS setup is code: one CDK stack in `infra/`, written in TypeScript.

```
Browser ── https ──> CloudFront ──┬── /*      ──> S3 (React build)
                                  └── /api/*  ──> internal load balancer ──> ECS Fargate (API) ──> RDS Postgres
```

- **One address.** The site and the API share a domain, so the session cookie is first-party and there is no CORS.
- **Private by default.** The load balancer and the database have no public address. CloudFront reaches the load balancer through a VPC origin, and the API connects to Postgres over verified TLS.
- **Secrets stay in AWS.** Database credentials, the TMDB token and the demo password live in Secrets Manager.
- **Safe releases.** Migrations run when the container starts, and ECS rolls back if the new version doesn't become healthy.
- **Sized for a demo.** One small API container and one single-AZ database. There is no NAT gateway: the API container has a public IP for calls to TMDB, but only the load balancer can connect to it.

First time in an AWS account (needs the AWS CLI and a running Docker):

```bash
aws login
npm run build -w @movie-night/web
npm run cdk -w @movie-night/infra -- bootstrap aws://<account-id>/eu-north-1
```

Then:

```bash
npm run deploy:diff      # preview what would change
npm run deploy           # build the web app and deploy the stack
npm run deploy:seed      # load demo data, only works on an empty database
npm run deploy:destroy   # remove everything, including the data
```

## Architecture

```
apps/
  api/   Fastify app, one folder per feature
    auth/        sessions, password hashing, auth hook
    circles/     circles, members, membership checks
    watchlist/   list, add, update, remove, cursor pagination
    picks/       pick.ts is a pure function; service.ts loads data and calls it
    reviews/     my review, sharing to circles
    feed/        main page feed
    movies/      MovieProvider interface with TMDB and local catalog implementations
    public/      unauthenticated landing page data
    db/          Drizzle schema, migrations runner, seed
  web/   React app
    api/         one TanStack Query hook module per resource
    components/  UI building blocks (Modal, TagPicker, PosterButton, ...)
    pages/       route-level screens
    test/        fake API for component tests
```

The browser talks only to our API (through the Vite proxy in development). The API owns all data access and the TMDB token. Each route validates input with zod, checks circle membership and calls a service function. Services return plain DTOs, never database rows.
