# Rive kitten (prototype)

The room's painted kitten, rigged in [Rive](https://rive.app) to compare with the GSAP version on
the landing page. Nothing in the app uses it yet.

- `kitten/` is a Rive CLI project: `scene.rml` and the painted parts in `art/`.
- `tools/export-parts.js` renders the parts from the live landing page (with their gouache filters)
  into `kitten/art/` and records where each sits in `tools/parts.json`.
- `tools/gen.js` writes `kitten/scene.rml`: the bones, the meshes and their weights (from each
  part's alpha), the timelines, the state machine and the pointer listeners.

The forelegs are separate rigid pieces (upper arm, forearm, paw for each side) so they can fold.
At rest both paws are tucked under her chin; they only reach out when she has a reason to.

## Try it

Install the Rive CLI (`rive docs` explains it), then:

```sh
rive rive/kitten
```

opens a window that rebuilds on save. What she does:

- **She starts asleep**, a flat loaf on her cushion. Move the pointer into the window and she wakes
  with a big front stretch.
- **Settled** (most of the time): she breathes, her tail sways, she watches the pointer.
- **Now and then**, picked at random: her tail tip flicks, she tilts her head, she lifts a paw and
  bats the air, or she kneads with both paws, eyes squeezed shut. Blinks run on their own, sometimes
  twice.
- **Click her** to pet her: happy eyes, chin up, tail up, a little kneading.
- **Click the toy mouse** and she pounces: crouch, wiggle, both paws land on it, pat pat, fold back.
- **Move the pointer out of the window** and she grows drowsy, tucks her paws under and naps as a flat loaf again (z's, tail draped). Come
  back and she wakes with a big front stretch.

## Shipping it

A local build keeps the `.riv` in memory. Writing one to disk takes `rive login` and
`rive rive/kitten --publish`, and the file carries Rive's splash-screen watermark unless the
workspace is on a paid plan.
