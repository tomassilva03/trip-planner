# Trip planner

A private web app where Tomás and Inês plan trips together: places, votes, a day-by-day
plan on a real map, and a budget in euros. The first trip is New York, 6 to 13 Feb 2027,
but every trip is data, so the app works for any future trip.

Stack: Next.js (App Router) + TypeScript + Tailwind CSS, Supabase (Postgres, Auth, Storage),
MapLibre GL with OpenFreeMap tiles, hosted on Vercel.

> This README grows with each milestone. Sections marked _TODO_ are filled in later.

## Requirements

- Node.js 20 or newer
- A free Supabase account, and a free Vercel account for hosting
- For local development and tests: Docker Desktop and the Supabase CLI (optional but recommended)

## Commands

| Command             | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Start the dev server on http://localhost:3000  |
| `npm run build`     | Production build                               |
| `npm run lint`      | ESLint                                         |
| `npm run typecheck` | TypeScript check                               |
| `npm run format`    | Prettier                                       |
| `npm test`          | Unit tests (Vitest)                            |
| `npm run test:e2e`  | End-to-end tests (Playwright, 390 and 1360 px) |
| `npm run seed`      | Load `seed-ny-2027.json` into Supabase         |
| `npm run photos`    | Fetch place photos from Wikimedia              |

## Setup

_TODO_

## Deploy

_TODO_
