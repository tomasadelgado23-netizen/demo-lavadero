# Lavadero — design system

Sources (read-only sync, 2026-12-15): `app/estilos/tema.css` (colors, fonts, easing, `bajita` variant), `app/estilos/utilidades.css` (base rules, `boton*`, `campo`, `llega`). Layout and component values come from `components/Demo.tsx`, `components/Lateral.tsx`, `components/BarrasMovil.tsx`, `components/Opciones.tsx`, `components/PantallaMostrador.tsx`, `components/AgendaDeHoy.tsx`, `components/ElegirLocal.tsx` and `components/Chapa.tsx`. `app/globals.css` only imports the two files above.

Theme: grafito oscuro con ámbar (`color-scheme: dark`). Every token below is mapped 1:1 to a Tailwind color `--color-<name>` in the `@theme inline` block of `app/estilos/tema.css`, except `--carroceria` and `--carroceria-luz`, which have no Tailwind alias.

## Colors

| Token | Value | Usage |
| --- | --- | --- |
| `--fondo` | `#141415` | Page background, field background (`app/estilos/tema.css`, `app/estilos/utilidades.css`) |
| `--lateral` | `#0f0f10` | Sidebar, mobile header and bottom bar, text on strong button (`app/estilos/tema.css`, `components/Lateral.tsx`) |
| `--superficie` | `#19191b` | Cards, local box in sidebar, sidebar hover (`app/estilos/tema.css`, `components/Lateral.tsx`) |
| `--hundido` | `#232325` | Active sidebar item and segment, secondary button (`app/estilos/tema.css`, `app/estilos/utilidades.css`) |
| `--hundido-hover` | `#2c2c2f` | Secondary button hover (`app/estilos/tema.css`) |
| `--borde` | `rgb(237 237 237 / 0.08)` | Dividers, card ring (`app/estilos/tema.css`) |
| `--borde-fuerte` | `rgb(237 237 237 / 0.16)` | Field border, secondary button ring (`app/estilos/tema.css`) |
| `--tinta` | `#ededed` | Text, strong button background, focus outline (`app/estilos/tema.css`) |
| `--tinta-hover` | `#ffffff` | Strong button hover (`app/estilos/tema.css`) |
| `--tinta-suave` | `#a1a1a6` | Secondary text, idle sidebar items (`app/estilos/tema.css`) |
| `--tinta-tenue` | `#8e8e94` | Tertiary text, counters, placeholders; reaches 4.5:1 also on `--hundido` (`app/estilos/tema.css`) |
| `--serie-2` | `#6e6e74` | Local 2 color (dot, chart line) (`app/estilos/tema.css`, `components/Lateral.tsx`) |
| `--ambar` | `#f2b200` | Local 1 color; background only of actions that send a WhatsApp (`app/estilos/tema.css`, `app/estilos/utilidades.css`) |
| `--ambar-hover` | `#ffc21a` | Primary (amber) button hover (`app/estilos/tema.css`) |
| `--ambar-suave` | `rgb(242 178 0 / 0.1)` | Amber tint behind amber text, e.g. «Completo» / «Sobrecupo» pill in the day agenda (`app/estilos/tema.css`, `components/AgendaDeHoy.tsx`) |
| `--ambar-texto` | `#f2b200` | Amber as text (passes 8:1 on graphite), pending counters (`app/estilos/tema.css`) |
| `--sobre-ambar` | `#141415` | Text on amber (`app/estilos/tema.css`) |
| `--error` | `#f0806f` | Errors, invalid field border (`app/estilos/tema.css`, `app/estilos/utilidades.css`) |
| `--listo` | `#4cc38a` | «Listo» button background (ends the wash) (`app/estilos/tema.css`, `app/estilos/utilidades.css`) |
| `--listo-hover` | `#62cf9a` | «Listo» button hover (`app/estilos/tema.css`) |
| `--sobre-listo` | `#141415` | Text on `--listo`: 8.3:1 (9.6:1 on hover) (`app/estilos/tema.css`) |
| `--chat` | `#0b141a` | Simulated WhatsApp background, dark segmented track (`app/estilos/tema.css`, `components/Opciones.tsx`) |
| `--chat-barra` | `#1f2c33` | Simulated WhatsApp bar (`app/estilos/tema.css`) |
| `--burbuja` | `#1f2c33` | Incoming chat bubble (`app/estilos/tema.css`) |
| `--burbuja-propia` | `#144d37` | Own chat bubble (`app/estilos/tema.css`) |
| `--chat-tinta` | `#e9edef` | Chat text (`app/estilos/tema.css`) |
| `--chapa` | `oklch(0.985 0.002 250)` | License plate face (Mercosur) / text on old black plate (`app/estilos/tema.css`, `components/Chapa.tsx`) |
| `--chapa-banda` | `oklch(0.42 0.14 262)` | Blue band on top of a Mercosur plate (`app/estilos/tema.css`, `components/Chapa.tsx`) |
| `--chapa-negra` | `oklch(0.22 0.008 250)` | Old black plate / text on Mercosur plate (`app/estilos/tema.css`, `components/Chapa.tsx`) |
| `--carroceria` | `oklch(0.52 0.16 28)` | Car illustration body (`app/estilos/tema.css`) |
| `--carroceria-luz` | `oklch(0.66 0.15 30)` | Car illustration highlight (`app/estilos/tema.css`) |

## Typography

| Token | Value | Usage |
| --- | --- | --- |
| `--font-sans` | `var(--fuente-figtree), ui-sans-serif, sans-serif` | Body and interface (Figtree) (`app/estilos/tema.css`, `app/estilos/utilidades.css`) |
| `--font-titulo` | `var(--fuente-bricolage), var(--fuente-figtree), sans-serif` | h1 and h2 (Bricolage Grotesque), weight 600, letter-spacing -0.01em (`app/estilos/tema.css`, `app/estilos/utilidades.css`) |
| `--font-mono` | `var(--fuente-geist-mono), ui-monospace, monospace` | Numbers, hours, phones, with `tabular-nums` (Geist Mono) (`app/estilos/tema.css`, `components/Lateral.tsx`) |
| `--font-cartel` | `var(--fuente-barlow-condensada), sans-serif` | License plate text, bold (Barlow Condensed) (`app/estilos/tema.css`, `components/Chapa.tsx`) |

- Sizes found: sidebar items 0.9375rem; field 1.0625rem; sidebar brand 1.1875rem; section h2 1.5rem (`text-2xl`); choose-local h1 1.75rem / 2rem from `sm`; phone in sidebar 0.8125rem; pills `text-sm`; bottom-bar labels `text-xs` (`components/Lateral.tsx`, `components/AgendaDeHoy.tsx`, `components/ElegirLocal.tsx`, `components/BarrasMovil.tsx`, `app/estilos/utilidades.css`).
- Weights: 400 body, 500 buttons and active items, 600 titles, bold plate.
- Artboards cannot load these web fonts: they use system stacks (`ui-sans-serif, system-ui`; `ui-monospace`; a condensed bold system sans for plates) in the same roles.

## Spacing and radius

- Button (`@utility boton`): min-height 48px, padding 0 1.125rem, radius 10px, weight 500 (`app/estilos/utilidades.css`).
- Field (`@utility campo`): width 100%, min-height 52px (44px from 64rem), padding 0 0.875rem, 1px `--borde-fuerte` border, radius 10px, background `--fondo`, font-size 1.0625rem; placeholder `--tinta-tenue`; `aria-invalid="true"` turns the border `--error` (`app/estilos/utilidades.css`).
- Layout: sidebar column 13.5rem (15rem from 2xl); main padding 1rem/1.25rem on mobile, 2rem/1.75rem on desktop, 1.25rem vertical on `bajita` (`components/Demo.tsx`).
- Sidebar: padding 0.75rem × 1.5rem; items min-height 36px (`min-h-9`), padding-x 0.5rem, radius 8px; local box radius 12px with `--borde` ring; «Cambiar de local» min-height 32px, radius 7px (`components/Lateral.tsx`).
- Cards: radius 16px (`rounded-2xl`), padding-x 1.25rem in lists (`components/PantallaMostrador.tsx`, `components/AgendaDeHoy.tsx`); choose-local card padding 1.5rem (`components/ElegirLocal.tsx`).
- Segmented options: track radius 10px, padding 4px; option radius 6px, min-height 44px (36px from lg) (`components/Opciones.tsx`).
- Pill: radius full, padding-x 0.5rem, `text-sm` (`components/AgendaDeHoy.tsx`). Plate: radius 5px, min-width 6.75rem, 1px border `rgb(0 0 0 / 0.3)` on the Mercosur plate and `rgb(255 255 255 / 0.3)` on the old black one, top band 6px (`--chapa-banda`) or 4px (`components/Chapa.tsx`).
- Mobile: header padding 1rem × 0.375rem; bottom bar 5 columns, items min-height 56px with 2px top border on the active one; header actions min-height 44px (`components/BarrasMovil.tsx`).
- Breakpoint variant `bajita`: `(min-width: 64rem) and (max-height: 720px)` — the 1366×650 notebook; tightens vertical padding (`app/estilos/tema.css`).

## Shadows

| Token | Value | Usage |
| --- | --- | --- |
| `active-highlight` | `inset 0 1px 0 rgb(255 255 255 / 0.08)` | Active sidebar item and selected segment (`components/Lateral.tsx`, `components/Opciones.tsx`) |
| `card-ring` | `0 0 0 1px var(--borde)` | Cards in Mostrador and day agenda (`components/PantallaMostrador.tsx`, `components/AgendaDeHoy.tsx`) |
| `secondary-ring` | `inset 0 0 0 1px var(--borde-fuerte)` | Secondary button (`app/estilos/utilidades.css`) |

## Motion

| Token | Value | Usage |
| --- | --- | --- |
| `--ease-salida` | `cubic-bezier(0.23, 1, 0.32, 1)` | Button press and `llega` (`app/estilos/tema.css`, `app/estilos/utilidades.css`) |

- Button: `transform 140ms var(--ease-salida)`, `background-color 140ms ease`; `:active` scales to 0.97 (`app/estilos/utilidades.css`).
- Choose-local card: 150ms box-shadow/transform, `active:scale-[0.98]` (`components/ElegirLocal.tsx`).
- `llega` (the message that arrives, the only protagonist motion): 260ms, from `opacity 0, translateY(10px) scale(0.97)`, delay `var(--espera, 0ms)` (`app/estilos/utilidades.css`).
- Reduced motion: `llega` keeps only the opacity fade; the choose-local card drops its transition and scale (`app/estilos/utilidades.css`, `components/ElegirLocal.tsx`).

## Component rules

- `boton-principal` (amber, `--sobre-ambar` text): only actions that send a WhatsApp (`app/estilos/utilidades.css`).
- `boton-listo` (green): «Listo» in Mostrador; finishes the wash, the notice is confirmed afterwards (`app/estilos/utilidades.css`).
- `boton-fuerte` (`--tinta` background, `--lateral` text): strong actions that do not send a WhatsApp (`app/estilos/utilidades.css`).
- `boton-secundario`: `--hundido` with `--borde-fuerte` inset ring (`app/estilos/utilidades.css`).
- Focus: `:focus-visible` 2px solid `--tinta`, offset 2px (`app/estilos/utilidades.css`).
- h1/h2 always in `--font-titulo` 600: the second typeface is what builds hierarchy (`app/estilos/utilidades.css`).
- Status is never color only: «Completo» / «Sobrecupo» are written in a pill (`components/AgendaDeHoy.tsx`).
- Local color: Local 1 `--ambar`, Local 2 `--serie-2`, same dot in the sidebar and in charts (`components/Lateral.tsx`).
- Desktop (≥ lg): left sidebar with brand, local box (dot, name, WhatsApp number, «Cambiar de local»), sections, Ajustes at the bottom (`components/Lateral.tsx`). Mobile (< lg): top header with local and «Cambiar», bottom bar with five sections (`components/BarrasMovil.tsx`).
- Target viewports: notebook 1366×650 (`bajita`), mobile 360px.
