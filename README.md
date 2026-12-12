# Movie Night

[![CI](https://github.com/CyberPanCake3000/MovieNight/actions/workflows/ci.yml/badge.svg)](https://github.com/CyberPanCake3000/MovieNight/actions/workflows/ci.yml)

> A shared movie watchlist that helps you pick tonight's film and share favorites with your friend groups.

Built as a technical challenge for Haufe Group team.

## The problem

Movies to watch are scattered across sticky notes, a chat with a friend and browser tabs. Every movie night starts with forty minutes of scrolling and checking reviews. Movies you loved are hard to share with the right group of friends. And the app has to be comfortable to use on a laptop by someone who doesn't see very well.

## What it does (planned MVP)

- **One watchlist** instead of notes and tabs: search movies (metadata from TMDB) and add them with mood tags.
- **Circles**: your partner, office colleagues or high school friends. Each circle has a shared watchlist anyone in it can add to, and a feed of recommendations.
- **Pick for me**: choose a mood, who you're watching with and how much time you have, get three suggestions instead of an endless list.
- **Share favorites**: rate a movie after watching and recommend it to the right circle.
- **Accessible, desktop-first UI**: large type, high contrast, full keyboard support.

## Tech stack

- **Monorepo**
- **API**: Node.js, TypeScript, Fastify, zod, Drizzle ORM, PostgreSQL
- **Web**: React, Vite, TypeScript, TanStack Query
- **Tooling**: ESLint, Prettier, Vitest, Playwright, GitHub Actions
- **Deploy**: AWS

## Getting started

_Work in progress. A single `docker compose up` will start the whole app._

Requirements: Node.js 22+, Docker.

```bash
cp .env.example .env   # optionally add your TMDB token
npm install
npm run db:reset       # start PostgreSQL in Docker, run migrations, load demo data
npm run dev:api        # start the API on http://localhost:4000
npm run dev:web        # The web app on http://localhost:5173
```

Check it: `curl localhost:4000/health` returns `{"status":"ok","database":"up"}`.

## Quality checks

```bash
npm run check              # typecheck + lint + format check + unit tests
npm run test:integration   # API tests against a real Postgres (needs npm run db:up)
```

## Status

🚧 Early setup.
