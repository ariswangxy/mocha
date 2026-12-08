---
version: 1
slug: "frontend-src-app"
primary_target: "frontend/src/app"
related_targets: []
---

# Mocha app (all screens)

Scope: the whole Expo app on web (desktop 1440, phone 390) and native; Operate mode. Audience: portfolio viewers on desktop trying the demo, and a first-time fosterer on a phone in short, sometimes worried moments. Job: talk to Mocha, approve what it proposes, see the cat's calendar and tasks. Constraints: preserve every feature, API and copy truth; readable contrast; no gamification; nothing childish.

Chosen direction: The Fridge Door (roll-assigned, chosen by the user on 2026-12-07). Memorable moment: Mocha's suggestion arriving as a paper note held by a caramel magnet, settling into a one-line receipt once confirmed.

## Direction contract

THESIS: Mocha is the fridge door of a foster home: it pins up what matters about the cat, and nothing goes up without you. It refuses the AI-chat landing page (glow, hero prompt box) and the card-per-section pet tracker.

OWN-WORLD: Cream door ground (#FAF6F0) with white paper surfaces (#FFFDF9) and cocoa ink (#2E211A); an oatmeal rail with cocoa text on desktop (revised 2026-12-08); one caramel magnet (#C47A3D) reserved for Mocha's suggestions and nothing else; muted magnet colours only as category dots. Hanken Grotesk for everything people read and use, Mocha's replies included; Literata for the cat's name and the odd editorial heading (revised 2026-12-08). Hierarchy by type scale and hairlines, not boxes; only notes are raised paper.

STORY: The visitor sees whose home this is (the cat's name plate, her day count, the rescue's pinned instruction), asks Mocha something, reads a reply that sounds like a friend's note, and confirms a suggestion that then lands on the calendar or task list. Raises kept: caramel only for suggestions (orienteering course), colour only on what is live (catalog sleeve), type not boxes (specimen), skipped and declined stay stamped in place (ticket wallet), the cat's name plate everywhere (character catalog), one UI family at few sizes (bitmap specimen).

FIRST VIEWPORT (as built, 2026-12-08): Desktop: 224px oatmeal rail left (neutral cat avatar plus Biscuit in Literata and "Settling in · Day 4 together", nav Mocha/Calendar/Tasks with the active item a flat tint, "Pinned by the rescue" instruction under a hairline, profile row at the bottom); a 760px chat column on cream: header "Mocha" with "Remembers N things about Biscuit", a short intro ("How's Biscuit doing today?", a demo label, up to three suggestion rows), Mocha's replies unboxed in Hanken 16/26, user messages in a compact soft cocoa-tint bubble, a suggestion note with magnet and a cocoa "Add to calendar" button, and a 56px composer with a 1px border and the send disc inline. Phone: same column under a compact "Mocha" header, cream bottom tab bar, the cat avatar top right opens Profile.

FORM: The Fridge Door, position 4 of 7 on my grounded list; seed:c70fb533fd2ce53f.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
