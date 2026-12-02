---
name: recreate-design
description: Recreate a lettering or logo design from a reference image as a Typeforge project. Use when the user gives an image and asks to match, copy or recreate its text style in Typeforge.
---

Read `AGENT-GUIDE.md` at the repository root and follow its loop.

1. Run `node script/forge.cjs describe` to see what the engine offers now.
2. Break the reference down with the "Reading a reference" questions.
3. Make `benchmark/<name>/`, copy the reference there as `reference.png` and
   write the compact project as `project.json` (and `model.js` if scripted).
   Render it with
   `node script/forge.cjs render <project> <out.png> --ref <reference> --scale 0.6`,
   look at the PNG, and iterate until the largest remaining differences are
   things the engine cannot do.
4. Write the `.typeforge` file to `outputs/` with `expand`.
5. Write `benchmark/<name>/gaps.json` (format in `benchmark/README.md`): scores,
   and every remaining difference with its class (`tuning`, `composition`,
   `missing-primitive`, `renderer-defect`). Reuse an existing `primitive` name
   when another sample wants the same capability.
6. Run `node script/forge.cjs bench <name>` to keep the render and
   `compare.png`, then show the comparison and report the gaps by class.
   Do not change the engine as part of a recreation unless asked; add new
   limits or recipes you found to `AGENT-GUIDE.md`.
