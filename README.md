# Movie Night

> Stop scrolling, start watching. A shared movie watchlist that helps you pick tonight's film and share favorites with your friend groups.

Built as a technical challenge for Haufe Group.

## The problem

Movies to watch are scattered across sticky notes, a chat with a friend and browser tabs. Every movie night starts with forty minutes of scrolling and checking reviews. Movies you loved are hard to share with the right group of friends. And the app has to be comfortable to use on a laptop by someone who doesn't see very well.

## What it does (planned MVP)

- **One watchlist** instead of notes and tabs: search movies (metadata from TMDB) and add them with mood tags.
- **Circles**: your partner, office colleagues or high school friends. Each circle has a shared watchlist anyone in it can add to, and a feed of recommendations.
- **Pick for me**: choose a mood, who you're watching with and how much time you have, get three suggestions instead of an endless list.
- **Share favorites**: rate a movie after watching and recommend it to the right circle.
- **Accessible, desktop-first UI**: large type, high contrast, full keyboard support.

## Tech stack

- **Monorepo** with npm workspaces: `apps/api`, `apps/web`, `packages/shared`
- **API**: Node.js, TypeScript, Fastify, zod, Drizzle ORM, PostgreSQL
- **Web**: React, Vite, TypeScript, TanStack Query
- **Tooling**: ESLint, Prettier, Vitest, Playwright, GitHub Actions
- **Deploy**: AWS

## Getting started

_Work in progress. A single `docker compose up` will start the whole app._

1. Copy `.env.example` to `.env` and (optionally) add your TMDB token.
2. Run the app (instructions coming with the first runnable version).

## Status

🚧 Early setup.
