# PayWindow design system

Consumer money-app surface for clip payout clarity. Mobile-first (`390px`), scales to centered column on desktop.

## Palette

| Token | Value | Use |
|-------|-------|-----|
| Canvas | `#0a0a0b` | Page background |
| Surface | `#141416` | Hero and cards |
| Foreground | `#fafafa` | Primary text |
| Muted | `rgba(255,255,255,0.58)` | Secondary copy |
| Lime | `#9eff00` | Money, primary CTA |
| Crimson | `#ff4d4d` | Skip / errors |
| Amber | `#ffc233` | Crowded signals |

## Typography

- **Family:** Plus Jakarta Sans (400–800).
- **Hero money:** extrabold, tabular nums, lime, ~52–84px responsive.
- **Verdict badges:** bold caps-ish labels in bordered pills.

## Voice

Plain English verdicts: `DEAD POOL — SKIP`, `SUPER CROWDED`, `WORTH CLIPPING`. Payout story as one line: views → gross → cap → fee → in your pocket.

## Motion

Single `payout-settle` animation when take-home amount or views change (scale + opacity ease-out).

## Components

- Compact top bar + full-width paste field + lime primary button.
- Payout hero: title, verdict pill, giant in-pocket amount, stat strip, view presets + slider.
- Pool feed: tappable cards (verdict, pool left, rate, per clipper).
- Pro waitlist: short copy, outline lime button, simple modal.