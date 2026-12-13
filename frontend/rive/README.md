# Rive kitten (prototype)

The room's painted kitten, rigged in [Rive](https://rive.app) to compare with the GSAP version on
the landing page. Nothing in the app uses it yet.

- `kitten/` is a Rive CLI project: `scene.rml` and the painted parts in `art/`.
- `tools/export-parts.js` renders the parts from the live landing page (with their gouache filters)
  into `kitten/art/` and records where each sits in `tools/parts.json`.
- `tools/gen.js` writes `kitten/scene.rml`: the bones, the meshes and their weights (from each
  part's alpha), the timelines, the state machine and the pointer listeners.

## Try it

Install the Rive CLI (`rive docs` explains it), then:

```sh
rive rive/kitten
```

opens a window that rebuilds on save. Move the pointer and she watches it; click her to pet her;
click the toy mouse and she pounces; move the pointer out of the window and she naps.

## Shipping it

A local build keeps the `.riv` in memory. Writing one to disk takes `rive login` and
`rive rive/kitten --publish`, and the file carries Rive's splash-screen watermark unless the
workspace is on a paid plan.
