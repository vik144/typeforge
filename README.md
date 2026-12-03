# Typeforge

A browser-based studio for 3D lettering: chrome, candy, glass and wood title
type with bevels, stacked outlines, badges, lighting and post effects. It
builds to a single offline HTML file.

**Try it:** [vik144.github.io/typeforge](https://vik144.github.io/typeforge/) (the app is at [/app/](https://vik144.github.io/typeforge/app/))

![Typeforge editor](work/desktop.png)

## Run it

Open it online at [vik144.github.io/typeforge/app](https://vik144.github.io/typeforge/app/), or
[download the single file](https://vik144.github.io/typeforge/Typeforge.html) to use offline. The
repository also includes a prebuilt copy, so you can open
`outputs/Typeforge.html` in any modern browser.

To rebuild from source, you need Python 3 and Node:

```bash
cd work/engine && npm install && cd ../..
python3 work/build.py          # writes outputs/Typeforge.html
./script/build_and_run.sh      # build and open (macOS)
```

## Drive it from a script

`script/forge.cjs` runs the built app headlessly so scripts and coding agents
can check, render and export projects:

```bash
cd work/test && npm install && cd ../..
node script/forge.cjs describe
node script/forge.cjs render my.json out.png
```

[AGENT-GUIDE.md](AGENT-GUIDE.md) documents the project format and the workflow
for recreating a design. [AGENTS.md](AGENTS.md) maps the source tree for anyone
changing the engine.

## License

MIT, see [LICENSE](LICENSE). Bundled fonts and libraries keep their own
licenses, listed there.
