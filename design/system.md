# Lavadero — design system

Source: `app/globals.css` (grafito oscuro y ámbar, con barra lateral; S35 vuelve al oscuro de la dirección C con las letras y reglas del mostrador de S30). Read-only sync.

## Colors

| Token | Value | Usage |
| --- | --- | --- |
| `--fondo` | `#141415` | Page background, fields (`app/globals.css`) |
| `--lateral` | `#0f0f10` | Sidebar and bars, segmented control track (`app/globals.css`) |
| `--superficie` | `#19191b` | Cards, sidebar hover (`app/globals.css`) |
| `--hundido` | `#232325` | Active sidebar item and segment, secondary button (`app/globals.css`) |
| `--hundido-hover` | `#2c2c2f` | Secondary button hover (`app/globals.css`) |
| `--borde` | `rgb(237 237 237 / 0.08)` | Dividers (`app/globals.css`) |
| `--borde-fuerte` | `rgb(237 237 237 / 0.16)` | Field and secondary button borders (`app/globals.css`) |
| `--tinta` | `#ededed` | Text, strong button, focus outline (`app/globals.css`) |
| `--tinta-hover` | `#ffffff` | Strong button hover (`app/globals.css`) |
| `--tinta-suave` | `#a1a1a6` | Secondary text (`app/globals.css`) |
| `--tinta-tenue` | `#8e8e94` | Tertiary text, counters, placeholders (≥ 4.5:1 on `--hundido`) (`app/globals.css`) |
| `--serie-2` | `#6e6e74` | Local 2 dot and chart line (`app/globals.css`) |
| `--ambar` | `#f2b200` | Local 1 dot; background only for actions that send a WhatsApp (`app/globals.css`) |
| `--ambar-hover` | `#ffc21a` | Primary button hover (`app/globals.css`) |
| `--ambar-suave` | `rgb(242 178 0 / 0.1)` | Amber tint (`app/globals.css`) |
| `--ambar-texto` | `#f2b200` | Amber as text (≥ 8:1 on every dark surface) (`app/globals.css`) |
| `--sobre-ambar` | `#141415` | Text on amber (`app/globals.css`) |
| `--error` | `#f0806f` | Errors, «Por cobrar» (`app/globals.css`) |
| `--listo` | `#4cc38a` | Done state (`app/globals.css`) |

## Typography

- Body: `--font-sans` = Figtree (`app/globals.css`). Titles (h1, h2): `--font-titulo` = Bricolage Grotesque, weight 600, letter-spacing -0.01em. Numbers: `--font-mono` = Geist Mono, tabular.
- Artboards cannot load these fonts; they use system stacks (`ui-sans-serif`, `ui-monospace`).

## Spacing and radius

- Buttons: min-height 48px, padding 0 1.125rem, radius 10px (`@utility boton`). Fields: min-height 52px (44px desktop), radius 10px (`@utility campo`).
- Sidebar: 13.5rem (15rem from 2xl), items min-height 36px, radius 8px (`components/Lateral.tsx`). Segmented control radius 10px outer, 7px inner (`components/ElegirLocal.tsx`).

## Shadows

| Token | Value | Usage |
| --- | --- | --- |
| `active-highlight` | `inset 0 1px 0 rgb(255 255 255 / 0.08)` | Active sidebar item and segment (`components/Lateral.tsx`, `components/Opciones.tsx`) |
| `card-ring` | `0 0 0 1px var(--borde)` | Mostrador cards (`components/PantallaMostrador.tsx`) |

## Motion

| Token | Value | Usage |
| --- | --- | --- |
| `--ease-salida` | `cubic-bezier(0.23, 1, 0.32, 1)` | Button press 140ms, `llega` 260ms (`app/globals.css`) |

Reduced motion: `llega` keeps only the opacity fade.

## Component rules

- Amber background only for actions that send a WhatsApp; other strong actions use `--tinta` (`boton-fuerte`).
- Focus: 2px solid `--tinta` outline, offset 2px.
- Desktop (≥ lg): left sidebar with the sections and Ajustes at the bottom; the top of the sidebar keeps room for the current local. Mobile (< lg): bottom bar with five sections, Ajustes in the top header.
- Target viewport: notebook 1366×650; mobile 360px.
