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

## kitten-bare: the hybrid's kitten (experiment)

`kitten-bare/` is the same kitten with nothing else: no room, no toys, no pointer listeners, on a
transparent artboard (`Mocha`, 1312 × 752) cropped to the room's kitten layer, so she draws exactly
where the landing page paints her. It shares `kitten/art`. `node tools/gen.js` writes both projects.

The page drives her through the `Mocha` view model; she never reads the pointer herself.

| Input | Type | What she does |
|---|---|---|
| `asleep` | boolean, starts true | drowses into the loaf and sleeps; false wakes her with a stretch |
| `calm` | boolean | reduced motion: settled, no idle fidgets |
| `stalk` | boolean | crouched, paws gathered, rump wiggling, pupils wide |
| `airborne` | boolean | mid-leap: paws reach out, tail streams; false lands her |
| `boxed` | boolean | in the box: only her head shows |
| `lookX`, `lookY` | number, -1..1 | where her eyes and head point (a joystick) |
| `pet` | trigger | happy eyes, chin up, kneads |
| `happy` | trigger | happy eyes, tail up |
| `pat` | trigger | landing on a toy: pat-pat, pleased, paws fold away |
| `startle` | trigger | pupils go wide |
| `slowBlink` | trigger | a slow blink |

The room (GSAP) still moves her layer: leaps, facing, squash and stretch. See
`src/components/landing/playHybrid.web.ts` and the lab at `/lab` (`npm run lab`).

To try it in a browser, the file has to be built with `rive kitten-bare --publish`, which needs
`rive login` once. It has no scripts, so nothing is sent off to be signed, but the account's plan
decides whether the file carries Rive's watermark. `npm run lab` copies the result
(`kitten-bare/build/mocha.riv`) and the runtime's wasm into `public/kitten-lab/`, which git ignores.
