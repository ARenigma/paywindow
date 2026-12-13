# PayWindow

PayWindow is an independent analytics tool for Content Rewards clippers. Inspect any public campaign URL for **real net payout**, **cash-in-bank timeline**, and **budget health** — backed by optional Neon snapshot history.

> PayWindow is not affiliated with Content Rewards or Whop.

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind CSS
- Neon Postgres (`@neondatabase/serverless`)
- Vitest for unit tests
- GitHub Actions snapshot workflow (twice daily)

## Quick start

```bash
npm install
cp .env.example .env.local   # optional Neon URL
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The live campaign inspector works without a database.

## Database & snapshots

```bash
export DATABASE_URL=postgres://...
npm run migrate
npm run snapshot -- --limit=25
```

`scripts/snapshot.ts` reads `https://contentrewards.com/sitemap-campaigns.xml`, fetches allowlisted campaign pages with `User-Agent: PayWindowBot/1.0`, parses embedded RSC data, and stores rows in `campaign_snapshots`.

## Scripts

| Command | Description |
|--------|-------------|
| `npm run dev` | Local dev server |
| `npm run build` | Production build |
| `npm test` | Vitest suite |
| `npm run lint` | ESLint |
| `npm run migrate` | Apply `sql/schema.sql` |
| `npm run snapshot` | Crawl campaigns (optional `--limit=N`) |

## Environment

| Variable | Required | Purpose |
|----------|----------|---------|
| `DATABASE_URL` | Optional | Neon Postgres for snapshots, index, events, waitlist |