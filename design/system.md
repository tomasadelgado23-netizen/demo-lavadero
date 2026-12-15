# Lavadero — design system

Source: `app/globals.css` (dirección B «mostrador claro»: papel cálido, tinta y ámbar). Read-only sync.

## Colors

| Token | Value | Usage |
| --- | --- | --- |
| `--fondo` | `#f3f2ef` | Page background (`app/globals.css`) |
| `--lateral` | `#fbfaf8` | Header and bars (`app/globals.css`) |
| `--superficie` | `#ffffff` | Cards, fields, active segment (`app/globals.css`) |
| `--hundido` | `#e9e7e2` | Segmented control track, hover (`app/globals.css`) |
| `--borde` | `rgb(28 27 25 / 0.1)` | Dividers (`app/globals.css`) |
| `--borde-fuerte` | `rgb(28 27 25 / 0.2)` | Field and secondary button borders (`app/globals.css`) |
| `--tinta` | `#1c1b19` | Text, active tab, strong button (`app/globals.css`) |
| `--tinta-hover` | `#34322e` | Strong button hover (`app/globals.css`) |
| `--tinta-suave` | `#5c5a55` | Secondary text (`app/globals.css`) |
| `--tinta-tenue` | `#6b6862` | Tertiary text, counters (`app/globals.css`) |
| `--serie-2` | `#8d8a84` | Local 2 dot and chart line (`app/globals.css`) |
| `--ambar` | `#f2b200` | Local 1 dot; only actions that send a WhatsApp (`app/globals.css`) |
| `--ambar-hover` | `#e0a400` | Primary button hover (`app/globals.css`) |
| `--ambar-suave` | `rgb(242 178 0 / 0.18)` | Amber tint (`app/globals.css`) |
| `--ambar-texto` | `#8a5a00` | Amber as text (contrast ≥ 4.5:1) (`app/globals.css`) |
| `--sobre-ambar` | `#1c1b19` | Text on amber (`app/globals.css`) |
| `--error` | `#b93a26` | Errors, «Por cobrar» (`app/globals.css`) |
| `--listo` | `#1d7f53` | Done state (`app/globals.css`) |

## Typography

- Body: `--font-sans` = Figtree (`app/globals.css`). Titles (h1, h2): `--font-titulo` = Bricolage Grotesque, weight 600, letter-spacing -0.01em. Numbers: `--font-mono` = Geist Mono, tabular.
- Artboards cannot load these fonts; they use system stacks (`ui-sans-serif`, `ui-monospace`).

## Spacing and radius

- Buttons: min-height 48px, padding 0 1.125rem, radius 10px (`@utility boton`). Fields: min-height 52px (44px desktop), radius 10px (`@utility campo`).
- Header tabs: min-height 36px, radius 8px; segmented control radius 10px outer, 7px inner (`components/Cabecera.tsx`).

## Shadows

| Token | Value | Usage |
| --- | --- | --- |
| `segment-active` | `0 1px 2px rgb(28 27 25 / 0.12)` | Active segment (`components/Cabecera.tsx`) |

## Motion

| Token | Value | Usage |
| --- | --- | --- |
| `--ease-salida` | `cubic-bezier(0.23, 1, 0.32, 1)` | Button press 140ms, `llega` 260ms (`app/globals.css`) |

Reduced motion: `llega` keeps only the opacity fade.

## Component rules

- Amber background only for actions that send a WhatsApp; other strong actions use `--tinta` (`boton-fuerte`).
- Focus: 2px solid `--tinta` outline, offset 2px.
- Target viewport: notebook 1366×650; mobile 360px.
