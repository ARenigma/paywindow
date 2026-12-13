# PayWindow design system

Operate-mode consumer money app (Oil UI + oil-motion-effect aligned). Mobile-first **390×844**; desktop adds a pools rail. Not a marketing scroll page.

## Governance

- Visual: [Oil UI `visual-language`](https://github.com/oil-oil/oil-ui/blob/main/references/visual-language.md) — **surfaces over borders**, one focal point per region, tabular money numerals.
- Motion: [Oil UI `motion`](https://github.com/oil-oil/oil-ui/blob/main/references/motion.md) + project **oil-motion-effect** skill (`npx skills add oil-oil/oil-ui --full-depth --skill oil-motion-effect`).
- Mode: tool/workflow — first screen is paste + payout hero, not a narrative landing.

## Palette

| Token | Value | Use |
|-------|-------|-----|
| Canvas | `#070708` | Page background + subtle lime vignette |
| Surface | `#121214` | Hero and panels |
| Surface raised | `#1a1a1e` | Chips / segmented track |
| Foreground | `#fafafa` | Primary text |
| Muted | `rgba(255,255,255,0.58)` | Secondary copy |
| Lime | `#9eff00` | Money, primary CTA, segmented indicator |
| Crimson | `#ff4d4d` | Skip / errors |
| Amber | `#ffc233` | Crowded / cap hints |

## Typography

- **Family:** Plus Jakarta Sans (400–800), max two roles (display + UI).
- **Hero money:** extrabold, `font-variant-numeric: tabular-nums`, lime, responsive clamp ~44–76px.
- **Body UI:** 14–16px equivalent; quest strip and stat labels ≥11px with contrast on canvas.
- **Verdict badges:** bold plain-English labels in bordered pills.

## Layout

- **App shell:** `100svh`, no document scroll; only `<main>` and sheet/rail lists scroll internally.
- **Pools:** bottom sheet (mobile) + right rail (desktop); never an infinite homepage feed.
- **Surfaces over borders:** `.surface-card` / `.surface-panel` for grouping; avoid nested grey boxes and heavy glass stacks.

## Motion tokens

| Token | Value |
|-------|--------|
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` |
| `--ease-exit` | `cubic-bezier(0.55, 0, 1, 0.45)` |
| Press | `100ms`, scale `0.97` (`.btn-press`) |
| Panel in / out | `320ms` / `200ms`, exit faster (`.sheet-wrap`) |
| UI (tabs, meter) | `220ms` |

### Required motions (Oil “three motions”)

1. **Press feedback** — `.btn-press` on primary actions.
2. **State continuity** — sliding `.segmented-indicator` for view presets and pool filters; sheets slide from bottom with mask fade.
3. **First hero enter once** — `.hero-card-loaded` only until `hero-enter` animation completes.

### Avoid

- Particle/confetti bursts, scroll-triggered list stagger, bouncy `scale(1.4)` pops.
- `prefers-reduced-motion`: keep `120–180ms` opacity fades; strip scale/translate (see `globals.css`).

## Components

- **SegmentedControl** — sliding lime indicator (tabs/filters/presets).
- **SheetRoot** — `Esc`, body scroll lock, focus restore, `transitionend` unmount.
- **Payout hero** — verdict, in-pocket amount (animated count-up), views slider + segments, stats, collapsed math.
- **Dock** — Browse pools + live take-home pill.

## Voice

Plain English verdicts: `DEAD POOL — SKIP`, `SUPER CROWDED`, `WORTH CLIPPING`. Payout story: views → gross → cap → fee → in your pocket.

## Verification

```bash
npx skills add oil-oil/oil-ui --full-depth -y
npx skills add oil-oil/oil-ui --full-depth --skill oil-motion-effect -y

npm run dev
node .agents/skills/oil-motion-effect/scripts/motion_check.mjs http://127.0.0.1:3000 --audit --out qa/motion-desktop
node .agents/skills/oil-motion-effect/scripts/motion_check.mjs http://127.0.0.1:3000 --audit --viewport 390x844 --out qa/motion-mobile
node .agents/skills/oil-ui/scripts/shoot.mjs http://127.0.0.1:3000 --size desktop,mobile --out qa/shots
```