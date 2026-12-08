# Mocha design system

Mocha's look follows **lovable.dev**'s design language. The values below were measured from the live site on 2026-12-07 (desktop at 1440×900 and phone at 390×844, home page and log-in page): CSS custom properties, computed styles of real elements, and the gradient stops of the hero artwork. Mocha keeps its own name, words, features and data; nothing of Lovable's branding (logo, heart mark, copy) or source code is used.

- Tokens in code: [`frontend/src/theme.ts`](frontend/src/theme.ts) (React Native, all platforms)
- The same tokens as CSS variables: [`frontend/design/tokens.css`](frontend/design/tokens.css)
- Components: [`Type.tsx`](frontend/src/components/Type.tsx), [`Form.tsx`](frontend/src/components/Form.tsx), [`Chat.tsx`](frontend/src/components/Chat.tsx), [`SignIn.tsx`](frontend/src/components/SignIn.tsx), [`TabBar.tsx`](frontend/src/components/TabBar.tsx)

## Principles (as observed)

1. **Near-monochrome.** Warm off-white pages, white raised surfaces, near-black ink. Colour lives in one place: the glow.
2. **Rings, not borders.** Edges are hairline box-shadow rings (0.5–1px, ink at 8–28%), so surfaces look cut, not outlined.
3. **Pills.** Buttons, inputs and chips are fully rounded. The primary action is a near-black pill with inner highlights.
4. **Tight display type.** Headings are semibold with −3% to −4% tracking; UI text is 14–16px regular, labels at weight 480.
5. **Soft depth.** Layered, low-alpha shadows; one deep shadow under the prompt box.
6. **Quiet motion.** Decelerating curves, short colour/opacity fades, a slight press-scale.

## Colour

| Token (`theme.ts`) | Value | Source on lovable.dev |
|---|---|---|
| `bg` | `#FBFAF8` | page, `--surface-raised` · `oklch(0.9853 0.0029 84.56)` |
| `surface` | `#FFFFFF` | `--bg-secondary` · `oklch(99.99% 0 107)` (cards, prompt box, inputs) |
| `well` / `backdrop` | `#F7F6F1` | `--surface-well` · `oklch(0.9725 0.0067 97.35)` (feature cards; Mocha's sidebar) |
| `ink` | `#1B1B1B` | headings · `oklch(0.2221 0 0)` |
| `ink2` | `#636363` | `--fg-tertiary` · `oklch(50% .001 107)` (sub-headings, captions) |
| `muted` | `#9B9B9B` | `--fg-quaternary` · `oklch(69% .001 107)` (placeholders) |
| `faint` | `#C9C9C9` | `--border-base` · `oklch(83.6% 0 107)` |
| `hairline` | `rgba(27,27,27,0.08)` | dividers: `1px solid oklch(0.2221 0 0 / 0.04–0.08)` |
| `accent` | `#171717` | primary button: `--bg-inverse` `oklch(0% 0 0 / .88)` + `--gradient-button-inverse` |
| `onAccent` | `#FAFAFA` | `--fg-inverse` · `oklch(98.51% 0 89.88)` |
| `accentSoft` | `#EEEDEA` | selected/pressed fill (ink at ~6% on the page) |
| `hover` / `pressed` | `rgba(0,0,0,.04)` / `.08` | `--glow-neutral-hover` / `--glow-neutral-pressed` |
| `focus` | `#1F55F1` | `--border-focus` / `--bg-accent` · `oklch(52.43% .2396 264.41)` |
| `danger` | `#E12429` | `--bg-destructive` · `oklch(58.53% .2203 26.56)` |

Calendar categories use Lovable's semantic palette as small dots and bars only: accent `#1F55F1` (vet), highlight `#DC207A` (medication), positive `#338500` (care), attention `#EF9E11` (foster org), special `#8E48FF` (other).

### The glow

From the hero artwork's SVG gradient stops: blue `#417FFF`, pink `#FF85E5`, rose `#FE1766`, orange `#FF6E1D`; reading top to bottom: white bloom → blue band → violet → pink core → rose → orange base. The focus underglow of the prompt box is `linear-gradient(90deg, #5E89F2, #FF66F4, #FE7B02)` blurred 6px.

Lovable draws its glow in the shape of its heart logo. Mocha rebuilds the colours with its own soft-band composition (`glowBackground` in `theme.ts`: layered radial and linear gradients, which render natively on iOS and Android as well as on the web). It appears in two places only: the desktop sign-in panel and the empty chat.

## Typography

Lovable's typeface is **Camera Plain Variable** (commercial, not redistributable). Mocha substitutes **Inter Tight** for display and **Inter** for UI: open grotesques with close proportions. Weight 480 maps to Inter Medium (500).

| Token (`type`) | Size / line height | Tracking | Weight | Source |
|---|---|---|---|---|
| `display` | 52 / 52 | −2.08 (−4%) | 600 | `--text-display-lmk`; hero h1 |
| `headingXl` | 44 / 53 | −1.76 | 600 | `--text-heading-xl-lmk` |
| `headingLg` | 36 / 42 | −1.08 | 600 | `--text-heading-lg-lmk` |
| `displaySm` | 32 / 34 | −1.28 | 600 | `--text-display-sm-lmk` (Mocha screen titles) |
| `headingMd` | 30 / 35 | −0.9 | 480 on forms | `--text-heading-md-lmk`; "Log in" title (30px, 480) |
| `headingSm` | 24 / 27 | −0.72 | 600 | `--text-heading-sm-lmk` |
| `title` | 18 / 22 | 0 | 480 | `--text-title-lmk` (card titles) |
| `body` | 16 / 24 | 0 | 400 | `--text-body-lmk` |
| `ui` | 16 / 20 | 0 | 400 / 480 | `--text-ui-lmk`, `--text-label-lmk` (labels, buttons) |
| `uiSm` | 14 / 21 | 0 | 400 | `--text-ui-sm-lmk` (nav, chips, eyebrows) |

Section labels are sentence case at 14px medium (Lovable has no uppercase eyebrows).

## Shape

| Token (`radius`) | Value | Source |
|---|---|---|
| `sm` | 14 | `--radius-menu-item-lmk` |
| `row` | 16 | `--radius-row-lmk` |
| `md` | 18 | `--radius-list-card-lmk` (list cards, proposal cards) |
| `lg` | 26 | `--radius-card-lmk` (feature cards; Mocha's month card) |
| `composer` | 28 | prompt box (`rounded-7`, 28px) |
| `pill` | 999 | buttons, inputs, chips |
| — | 19 / 3 | `--radius-prompt-bubble-lmk` / tail (Mocha's user bubble) |
| — | 12 | `--radius-hero-lmk` (the sign-in glow panel) |
| — | 10 | `--radius-menu-link-lmk` (sidebar items) |

Spacing keeps Mocha's 4-point scale (`xs 4, sm 8, md 16, lg 24, xl 32, xxl 48`); Lovable's card padding is 28px, gutters 16–24px.

## Depth

| Token (`shadow`) | Value | Source |
|---|---|---|
| `surface` | `0 0 0 .5px rgba(119,119,113,.28), 0 1px 1px rgba(0,0,0,.04)` | `--shadow-surface-xxs` |
| `floating` | ring + `0 4px 6px -2px …, 0 2px 3px -1px …` | `--shadow-floating-*` |
| `composer` | `0 0 0 1px rgba(0,0,0,.08), 0 25px 50px -12px rgba(0,0,0,.25)` | prompt box: `ring-1 ring-black/8 shadow-2xl` |
| `buttonInverse` | `inset 0 1px 0 rgba(255,255,255,.24), inset 0 -1px 0 rgba(255,255,255,.16), 0 2px 2px -1px rgba(0,0,0,.12), 0 4px 4px -2px rgba(0,0,0,.12)` | "Get started" `::after` |
| `buttonNeutral` | `inset 0 0 0 1px rgba(0,0,0,.12), 0 1px 1px rgba(0,0,0,.04)` | `--shadow-button-neutral` |
| `input` / `inputFocus` | `inset 0 2px 2px -1px rgba(0,0,0,.04), inset 0 4px 4px -2px rgba(0,0,0,.02)` + 1px ring (grey → `#1F55F1`) | `--shadow-input-base`; log-in email field |

Gradients: `--gradient-button-inverse` (`#2A2A2A → #050505` over the near-black fill), `--gradient-button-neutral` (`transparent → rgba(0,0,0,.04)`), `--gradient-input-fill` (`rgba(0,0,0,.02) → transparent`). Header: translucent page colour with `backdrop-filter: blur(24px)`.

## Motion

| Token (`motion`) | Value | Source |
|---|---|---|
| `fast` | 150ms | colour transitions (`color .15s cubic-bezier(.4,0,.2,1)`) |
| `base` | 300ms | opacity fades (`opacity .3s cubic-bezier(.2,0,0,1)`) |
| `slow` | 500ms | entrances (`scale .5s cubic-bezier(.22,1,.36,1)`) |
| `decelerate` | `cubic-bezier(.2, 0, 0, 1)` | `--ease-decelerate-lmk` |
| `outQuint` | `cubic-bezier(.22, 1, .36, 1)` | `--ease-out-quint-lmk` |

Mocha uses: fade-and-lift on new content (320ms), the prompt box underglow fading in on focus (300ms, decelerate), press-scale 0.98 on buttons, hover glows (`hover`/`pressed` fills) on web.

## Components

| Component | Spec | In Mocha |
|---|---|---|
| Primary button | near-black pill, 42px (44 on forms), 0 20px, 16px/480 `#FAFAFA`, `buttonInverse` + inverse gradient | `PillButton` |
| Secondary button | white pill, `buttonNeutral` ring, ink text | `PillButton variant="secondary"` |
| Small button / chip | 32px pill, 0 12–14px, 14px | `PillButton size="sm"`, `Chips` (chosen = inverse) |
| Input | 44px pill, 0 16px, white + input gradient, inset shadow, ring turns `#1F55F1` on focus; label above, 16px/480 ink | sign-in `Field`, task quick-add |
| Prompt box | white, 28px corners, 0.5px white border, ring + `shadow-2xl`, 12px padding; text above, toolbar row below with a 32px round dark send button; gradient underglow on focus | chat `Composer` |
| List card | white, 18px corners, `surface` ring, hairline row dividers | profile sections, task groups, agenda, proposal cards |
| Feature card | 26px corners, 28px padding | month card |
| Navigation | 14px links, 36px rows, hover `rgba(0,0,0,.04)`; header translucent + blur | sidebar (chosen item = raised white chip), bottom tab bar |
| Log-in page | 350px form column (mark, 30px/480 title, outlined alternatives, "OR" divider, labelled pill inputs, full-width dark button, underlined switch link); glow panel inset 16px with a frosted prompt box | `SignIn` |
| Hero | centred display title, ink2 subtitle, prompt box over the glow | empty chat (`Welcome` + composer on the glow) |
