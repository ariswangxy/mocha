---
name: Mocha
description: Your first foster. You're not alone. A fridge door of cream, paper and cocoa ink, with one caramel magnet for Mocha's suggestions.
colors:
  cream-door: "#FAF6F0"
  paper: "#FFFDF9"
  well: "#F3ECE2"
  cocoa-ink: "#2E211A"
  ink-2: "#6B5749"
  muted: "#7A6658"
  faint: "#9C8A7C"
  hairline: "rgba(46, 33, 26, 0.12)"
  accent: "#2E211A"
  on-accent: "#FAF6F0"
  accent-soft: "#EFE3D4"
  hover: "rgba(46, 33, 26, 0.05)"
  pressed: "rgba(46, 33, 26, 0.09)"
  focus: "#2E211A"
  brick: "#B3412E"
  sage: "#5E7D58"
  magnet: "#C47A3D"
  magnet-ink: "#95561F"
  rail: "#2E211A"
  rail-raised: "#3B2B22"
  on-rail: "#F6EDE2"
  on-rail-2: "#CDBBA8"
  backdrop: "#F3ECE2"
  category-vet: "#3F6E8C"
  category-medication: "#A14F6D"
  category-care: "#5E7D58"
  category-foster: "#6B5BA0"
  category-other: "#8A7A6E"
typography:
  hero:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "34px"
    fontWeight: 600
    lineHeight: "40px"
    letterSpacing: "-0.6px"
  display:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: "36px"
    letterSpacing: "-0.75px"
  heading-sm:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: "28px"
    letterSpacing: "-0.3px"
  title:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: "25px"
    letterSpacing: "-0.1px"
  voice:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: "27px"
  body:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
  ui:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: "20px"
  ui-sm:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: "20px"
  caption:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
rounded:
  note: "8px"
  sm: "12px"
  composer: "22px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "42px"
  button-primary-sm:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "34px"
  button-primary-lg:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "46px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.cocoa-ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "42px"
  button-secondary-hover:
    backgroundColor: "{colors.well}"
  button-secondary-pressed:
    backgroundColor: "{colors.accent-soft}"
  button-text:
    textColor: "{colors.cocoa-ink}"
    typography: "{typography.ui}"
  button-text-destructive:
    textColor: "{colors.brick}"
    typography: "{typography.ui}"
  chip:
    textColor: "{colors.cocoa-ink}"
    typography: "{typography.ui-sm}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "34px"
  chip-selected:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.cocoa-ink}"
  input-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.cocoa-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "46px"
  input-quick-add:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.cocoa-ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "46px"
  composer:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.cocoa-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.composer}"
    padding: "12px 14px 10px"
  pinned-note:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.cocoa-ink}"
    rounded: "{rounded.note}"
    padding: "22px 22px 16px"
    width: "460px"
  magnet:
    backgroundColor: "{colors.magnet}"
    rounded: "{rounded.pill}"
    size: "22px"
  rescue-pin:
    backgroundColor: "{colors.cocoa-ink}"
    rounded: "{rounded.pill}"
    size: "16px"
  user-message:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.cocoa-ink}"
    typography: "{typography.body}"
    padding: "11px 18px"
  nav-rail:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.on-rail-2}"
    width: "264px"
  nav-rail-item-active:
    backgroundColor: "{colors.cream-door}"
    textColor: "{colors.cocoa-ink}"
    typography: "{typography.ui}"
    rounded: "{rounded.sm}"
    height: "40px"
  nav-bottom-bar:
    backgroundColor: "{colors.cream-door}"
    textColor: "{colors.ink-2}"
  calendar-day-selected:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.pill}"
    size: "38px"
---

# Design System: Mocha

Source of truth: [`frontend/src/theme.ts`](frontend/src/theme.ts) (React Native, every platform). CSS mirror: [`frontend/design/tokens.css`](frontend/design/tokens.css), for plain web surfaces. If this file and `theme.ts` ever disagree, `theme.ts` wins and this file is stale. Components that carry the system: `components/Chat.tsx`, `Form.tsx`, `TabBar.tsx`, `ScreenHeader.tsx`, `Type.tsx`, `States.tsx`, `SignIn.tsx`, `MonthGrid.tsx`.

## Overview

**Creative North Star: "The Fridge Door"**

Mocha is the fridge door of a foster home. It pins up what matters about the cat, and nothing goes up without you. Every screen is the cream door; the few things that are actually pinned (Mocha's suggestion, the rescue's instruction, the composer you write on) are white paper with a soft drop beneath. Everything else is set straight on the door in cocoa ink, organised by type and hairlines rather than boxes.

Two voices share the door. Hanken Grotesk is the interface: titles, buttons, lists, labels. Literata is Mocha's voice and the cat's name: replies, the welcome line, note titles, the rescue's words. On desktop a cocoa enamel rail holds the cat's name plate, the three places and the rescue's pinned instruction. On a phone the same column sits over a cream bottom bar, with the cat's coat avatar in the top right.

There is exactly one bright thing: a caramel magnet, and it belongs to Mocha's suggestions. When a suggestion is confirmed the note settles into a one-line receipt that stays on the door; skipped and declined suggestions stay too, stamped. Nothing is gamified, nothing glows, and the door is calm even when the news is not.

**Key Characteristics:**
- Cream ground, white paper, cocoa ink; warm and low-contrast in hue, high-contrast in value.
- One caramel accent, reserved for Mocha's suggestions.
- Hierarchy by type scale and hairlines; only notes and the composer are raised.
- Serif for Mocha's voice and the cat, grotesque for the interface.
- Pills for actions, near-square paper for notes.
- Decided suggestions leave receipts and stamps instead of vanishing.

## Colors

A warm cocoa-and-cream palette where value carries the hierarchy and hue is spent on almost nothing.

### Primary
- **Cocoa Ink** (`cocoa-ink`, also `accent`, `focus`, `rail`): all primary text and icons (14.5:1 on the door), the primary pill, the selected calendar day, the checked task, focus rings, and the desktop rail's enamel.
- **Cream Door** (`cream-door`): the ground of every screen, the phone tab bar, the active rail item and the text on cocoa (`on-accent`).
- **Paper** (`paper`): only what is pinned or written on: notes, the composer, inputs, secondary pills, the sign-in form panel.

### Secondary
- **Caramel Magnet** (`magnet`): the domed disc that holds Mocha's suggestion note. Nothing else. It is 3.2:1 on cream, so it is a shape, never text.
- **Caramel Ink** (`magnet-ink`): the reserved text form of the caramel (5.4:1 on cream), for any future label that belongs to a suggestion. Defined in the theme; not yet used by the build.

### Tertiary
- **Brick** (`brick`): destructive actions ("Delete event", "Delete task", "Forget", "Start a fresh conversation"), failed sends, failed suggestion items and sign-in errors. 5.3:1 on cream.
- **Sage** (`sage`): the round check on a receipt line, the mark that something landed.
- **Category dots** (`category-vet` slate, `category-medication` plum, `category-care` sage, `category-foster` violet, `category-other` taupe): small dots beside events and suggestion items (8 to 9px). Muted, distinct from each other and from the caramel. Dots only, never fills or text.

### Neutral
- **Ink 2** (`ink-2`): secondary text, captions, section labels, the speaker name, stamps (6.3:1).
- **Muted** (`muted`): placeholders and resting icons (5.0:1).
- **Faint** (`faint`): days outside the shown month (3.1:1). Also the stroke of an open task's checkbox, where 3:1 is the non-text minimum.
- **Hairline** (`hairline`, cocoa at 12%): every divider and group rule.
- **Well** (`well`) and **Backdrop** (`backdrop`): hover fill on paper pills; the surround behind the phone-width column on narrow web.
- **Accent Soft** (`accent-soft`): the person's own message bubble, selected chips, skeleton bars, the disabled send button.
- **Hover / Pressed** (cocoa at 5% / 9%): row and chip feedback.
- **Rail Raised** (`rail-raised`), **On Rail** (`on-rail`, 13.4:1), **On Rail 2** (`on-rail-2`, 8.4:1): the pinned rescue note on the rail, and text on the cocoa rail.

### Named Rules
**The One Magnet Rule.** Caramel (`magnet`, `magnet-ink`) appears only on Mocha's suggestions. Not on buttons, links, focus, selection, the logo or the rail. If something is caramel and is not a pending suggestion, it is wrong.

**The Rescue Is Cocoa Rule.** The rescue's and vet's instructions are pinned with a cocoa pin (cream on the rail), never the caramel magnet. The rescue's word is not Mocha's suggestion, and the colour says so.

**The Brick Is For Breaking Rule.** Brick marks only destructive actions and failures. Overdue tasks are not failures: they say "Still open" in firmer type (Hanken 600 in cocoa ink), never in red.

**The 4.5 Floor Rule.** Every text colour clears 4.5:1 on both cream and paper. The single exception is `faint` (3.1:1), which is text only on out-of-month calendar days.

## Typography

**Interface Font:** Hanken Grotesk (400, 500, 600), with system-ui fallback.
**Voice Font:** Literata (400, 600), with Georgia fallback.

**Character:** A warm, open grotesque that stays legible small, paired with a reading serif that sounds like a handwritten note from a friend. The pairing does a job: the serif tells you who is speaking.

### Hierarchy
- **Hero** (Literata 600, 34/40, -0.6px): the welcome line on a fresh account, "Your first foster. You're not alone."
- **Display** (Hanken 600, 30/36, -0.75px): screen titles ("Mocha", "Calendar", "Tasks"). Marked as headers.
- **Heading Small** (Literata 600, 22/28, -0.3px): the cat's name on the rail name plate.
- **Title** (Literata 600, 19/25, -0.1px): a suggestion note's item titles.
- **Voice** (Literata 400, 17/27): Mocha's replies, set unboxed; max width 680px.
- **Body** (Hanken 400, 16/24): the person's own words, inputs, row labels.
- **UI** (Hanken 600, 15/20): button labels, text buttons; rail nav at 500, active at 600.
- **UI Small** (Hanken 400, 14/20): chips, sub-leads, small pill labels at 600.
- **Label** (Hanken 600, 14/20, `ink-2`): section titles. Sentence case, marked as headers.
- **Caption** (Hanken 400, 13/18, `ink-2`): metadata, hints, the "Mocha" speaker name (at 600).

Editor sheets (event, task) title their field at Hanken 600, 24/30, -0.4px, and the profile's cat name is Literata 600, 26/32; both are set inline rather than from the scale.

### Named Rules
**The Two Voices Rule.** Literata is Mocha's voice and the cat's name: replies, the welcome, note titles, rescue instructions, the cat's name plate and the "M" mark. Hanken Grotesk is everything the interface says. Never set a button, label or list in Literata, and never set Mocha's reply in Hanken.

**The Sentence Case Rule.** No uppercase, no tracked-out small labels, no eyebrows above titles. Labels are sentence case at 14px, 600, in `ink-2`.

## Layout

A single reading column on the cream door. Every list, section and header shares one inset, `space.lg` (24px), so text edges line up down the screen. Sections stack at `space.xl` (32px) apart; section labels sit `space.sm` (8px) above their group.

- **Phone (below 860px):** full-width column; on narrow web it is capped at 480px and centred over the `backdrop` with hairline sides. A cream bottom tab bar (Mocha, Calendar, Tasks) with a top hairline. The cat's coat avatar (38px) at the top right of each screen header opens Profile.
- **Desktop (860px and wider, `layout.wideMin`):** a 264px cocoa rail on the left; screens are centred, the chat column at 760px (`layout.content`) and the calendar at 1040px (`layout.calendar`), where the month (flex 3) sits beside the day's agenda (flex 2). Profile, event and task open as sheets held to a 640px form width.
- **Sign-in on desktop:** the form on a paper panel at left (column max 360px), the cream "door" at right showing a rescue note, an exchange and a pinned suggestion as a preview of the product.
- **Rhythm:** 4 / 8 / 16 / 24 / 32 / 48px. Rows are at least 52px tall (form rows) or 56px (list rows); touch targets get `hitSlop` of 8 to 12px.

### Named Rules
**The No Cards Rule.** Lists are never cards. Rows sit straight on the door between hairlines, in a group with a hairline top and bottom, at the one inset (`space.lg`). Hover is a 10px-radius tint bleeding 10px past the text edge, not a box.

## Elevation & Depth

Flat by default, with paper as the only lift. Depth is a physical metaphor: things pinned to the door cast a soft drop downward; everything else is printed on the door and casts nothing. Controls carry inset rings instead of borders.

### Shadow Vocabulary
- **Note** (`0 1px 0 rgba(46,33,26,0.06), 0 14px 28px -14px rgba(46,33,26,0.35)`): suggestion notes, rescue notes on the door and the phone's rescue pin strip.
- **Composer** (`0 0 0 1px rgba(46,33,26,0.12), 0 18px 36px -20px rgba(46,33,26,0.3)`): the chat composer; on focus the ring becomes 1.5px solid cocoa.
- **Magnet** (`inset 0 -3px 0 rgba(0,0,0,0.18), 0 3px 6px rgba(46,33,26,0.3)`): the domed caramel disc and, at 2px, the cream rail pin.
- **Button** (`inset 0 1px 0 rgba(255,255,255,0.12), 0 2px 4px -1px rgba(46,33,26,0.3)`): the cocoa primary pill and the live send button.
- **Quiet ring** (`inset 0 0 0 1px rgba(46,33,26,0.2)`): secondary pills, chips, demo suggestions and inputs at rest.
- **Input focus / error** (`inset 0 0 0 1.5px` cocoa / brick): focused input and selected chip; invalid input. The same cocoa ring marks today on the month grid.
- **Rail item** (`0 1px 2px rgba(0,0,0,0.25)`): the active cream pill on the rail.

### Named Rules
**The Only Paper Is Pinned Rule.** Only notes and the composer cast the note-style drop. A list row, a section or a screen never does.

**The No Glow Rule.** No gradients, glows or coloured shadows. Every shadow is cocoa or black at low alpha and falls downward. The one `linear-gradient` in the build is the coat avatar's hard-stop bands, which draw stripes, not a blend.

## Shapes

Three silhouettes. Paper notes are almost square (8px), like a cut sheet. Controls are soft (12px fields and rail items, 10px row hovers, 22px composer). Actions are pills (999px): buttons, chips, the quick-add field, the send disc. The user's bubble is 20px with a 6px tail corner at the bottom right. Pins and magnets are circles. A pending suggestion note hangs at -0.5deg, settled from -2.2deg as it drops.

## Components

### Buttons
Cocoa, round and few: one primary per moment.
- **Shape:** full pill (999px). Heights 34px (`sm`), 42px (`md`), 46px (`lg`); horizontal padding 16 / 20 / 22px.
- **Primary:** cocoa fill, cream text, Hanken 600 at 15px (14px for `sm`), the Button shadow.
- **Secondary:** paper with the quiet cocoa ring; hover fills `well`, press fills `accent-soft`.
- **Text button:** Hanken 600 15px in cocoa ("Not now", "Save", "Cancel" in `ink-2`); brick only when destructive.
- **States:** hover drops primary opacity to 0.92; press scales to 0.98; disabled is 0.4 opacity.
- **Naming:** a suggestion's primary button names what it will do: the verb for one item ("Add task", "Add to calendar"), "Add both" for two, "Add all N" for more. Never "Confirm" or "OK".

### Chips
- **Style:** 34px pill, transparent with the quiet ring, Hanken 400 14px.
- **Selected:** `accent-soft` fill, 1.5px cocoa ring, text at 600. Single choice, exposed as radios.

### Inputs / Fields
- **Sign-in fields:** 46px tall, 12px radius, paper, quiet ring; focus is a 1.5px cocoa inset ring; error is a 1.5px brick ring with a brick caption below.
- **Form rows:** inline, right-aligned values with no box, inside a hairline group; a 104px `ink-2` label at left. `stacked` rows put the label above text that must be read whole.
- **Composer:** a paper strip, 22px radius, with the Composer shadow; a growing multiline input (40 to 160px), a hint caption and a 34px send disc (cocoa when there is text, `accent-soft` when empty).
- **Quick add (tasks):** a 46px paper pill with the quiet ring.

### Navigation
- **Desktop rail:** 264px of cocoa enamel. The name plate (44px coat avatar, the cat's name in Literata 22px, the stage line in `on-rail-2`), three nav items (40px, 12px radius, Feather icons at 18px; active is a cream pill with cocoa text at 600; hover is `rail-raised`), the rescue's pinned instruction as a `rail-raised` note in Literata 14/21, and the profile row at the bottom.
- **Phone bottom bar:** cream with a top hairline, three items with 21px icons and 12px labels; active is cocoa at 600, resting is `ink-2`.
- **Focus:** a 2px cocoa outline offset 2px everywhere; on the cocoa rail the same 2px ring is cream (`on-rail`) so it stays visible.

### Pinned Note (signature)
Mocha's suggestion, held to the door by the caramel magnet. Paper, 8px radius, Note shadow, padding 22 / 22 / 16, max width 460px. A 22px caramel magnet sits centred on the top edge (top -10px). Item titles are Literata 600 19px; details are 14px captions; multiple items are split by hairlines, with a hanging 8px category dot so titles align. Actions: a small primary pill named for its action, and "Not now".
- **Motion:** the note drops 12px and settles from -2.2deg to -0.5deg over 420ms (ease-out quint), then the magnet snaps from 1.35x to 1x over 220ms. Under reduced motion both are skipped and the note appears in place.
- **Rescue variant:** the same paper note with a 16px cocoa pin instead of the magnet. On phones the rescue instruction is a compact strip under the header (8px cocoa pin, "Pinned by the rescue" label, Literata 15/22, two lines).

### Receipts and Stamps
Once decided, a note never vanishes. Approved items become a line: an 18px sage check disc, the past-tense verb in 600 ("Added to tasks", "Added to the calendar"), then the title and detail in `ink-2`. Declined, skipped and expired items keep their title beside a small stamp ("Not added", "Skipped", "Expired"): 12px Hanken 600 in `ink-2`, a 1px ring, 4px radius. A failed item is a brick line with an alert icon and the reason.

### Messages
- **Mocha:** unboxed Literata 17/27 at the column inset, headed by "Mocha" in 13px Hanken 600 `ink-2` at the start of a turn.
- **The person:** an `accent-soft` bubble at the right, max 82% wide, Hanken 16/24.
- **Failed send:** the bubble at 0.75 opacity, then "Not sent" with brick alert icon, underlined "Retry" and "Edit", a reason, and a reminder to call the rescue or a vet if the cat seems unwell.
- **Typing:** three 7px `ink-2` dots breathing in sequence.

### Welcome and States
- **Welcome:** the hero line in Literata, two Voice paragraphs, then two secondary pills as quick replies. Each block fades up 8px over 320ms, 160ms apart.
- **Skeleton rows:** `accent-soft` bars between hairlines, breathing 0.55 to 1 opacity over 900ms; still under reduced motion.
- **Load error:** title in Hanken 500, message in `ink-2`, a small secondary "Try again" pill. The route error centres the same block at max 360px.

### Month Grid
No box. Single-letter weekdays in 12px 600 `ink-2`; 38px day discs; the selected day is a cocoa disc with cream text, today is a 1.5px cocoa ring, out-of-month days are `faint`. A 6px category dot under days with events.

### Pet Avatar
The cat's coat as three hard-edged diagonal bands (118deg) from the coat field, in a circle with a 2px ring of the ground colour and a 1px hairline beyond. Before a coat is known it is Mocha's "M" in Literata 600 on a cocoa disc (cream disc on the rail), never an invented cat.

### App Mark
The same "M" is the app's mark everywhere outside the app: the app icon (cream `#F6EDE2` Literata 600 "M" on full-bleed cocoa `#2E211A`), the favicon (the same on a cocoa disc), the Android adaptive icon (cream "M" inside the safe zone over cocoa) and its monochrome variant. The web page's background and theme colour are the cream door `#FAF6F0`, set in `public/index.html` so loading never flashes white. The Android notification accent is `ink-2` `#6B5749`, never caramel.

## Do's and Don'ts

### Do:
- **Do** reserve caramel (`magnet`, `magnet-ink`) for Mocha's pending suggestions only.
- **Do** pin rescue and vet instructions with a cocoa pin (cream on the rail).
- **Do** set Mocha's words, the cat's name and note titles in Literata; set everything the interface says in Hanken Grotesk.
- **Do** put lists in hairline groups at the one inset (`space.lg`, 24px), straight on the cream.
- **Do** use a 2px cocoa focus ring offset 2px on every interactive element (cream on the rail).
- **Do** say overdue with firmer type: "Still open" in Hanken 600 cocoa.
- **Do** name the proposal button for its action: "Add task", "Add both", "Add all N".
- **Do** leave decided suggestions on the door as receipts or stamps.
- **Do** skip the note's drop and the magnet's snap when reduced motion is on.
- **Do** keep every text pair at 4.5:1 or better; `faint` is the only exception, and only on out-of-month days.

### Don't:
- **Don't** use caramel for buttons, links, focus, selection, the brand mark or the rescue's notes.
- **Don't** wrap lists, sections or settings in cards; only notes and the composer are raised paper.
- **Don't** use gradients, glows, coloured shadows or eyebrow labels above titles.
- **Don't** use brick for anything but destructive actions and failures; overdue is never red.
- **Don't** label a suggestion's action "Confirm", "OK" or "Approve".
- **Don't** add badges, streaks, progress rings or other gamification.
- **Don't** use `faint` for any other text.
