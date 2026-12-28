# GAL1 Board

GAL1 Board is a local-first visual board for placing, moving, scaling, layering, copying, deleting, and editing image and text nodes.

It runs as a Vite/React app during development and can be packaged as a standalone Windows desktop app with Electron.

## Commands

Install dependencies:

```bash
npm install
```

Run the browser dev server:

```bash
npm run dev -- --host 127.0.0.1
```

Build the web app:

```bash
npm run build
```

Run the desktop app locally:

```bash
npm run desktop
```

Build the portable Windows executable:

```bash
npm run build:exe
```

The generated portable app is written to:

```text
release/GAL1-Board-0.0.0-x64.exe
```

See `PROJECT_OVERVIEW.md` for the fuller product and architecture notes.
