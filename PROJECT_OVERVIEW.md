# GALBOARD Project Overview

Date: 2026-05-20

## What GALBOARD Is

GALBOARD is a local-first visual board built with React, Vite, and Electron.

It is designed as a tactile infinite workspace where the user can place, move, scale, layer, copy, delete, and edit visual nodes.

The same React app runs in the browser during development and can be packaged as a standalone Windows desktop app.

Current node types:

- image nodes
- text nodes

The browser/dev build persists board state in IndexedDB. The Windows desktop build uses a local JSON file through Electron IPC so it does not depend on browser IndexedDB.

## Current Features

- Pan the workspace by dragging empty board space.
- Zoom the board without changing browser zoom.
- Drag the top-right percentage left/right to zoom out/in.
- Double-click the percentage to reset board zoom to `100%`.
- Press `E` to center the viewport on selected nodes, or all nodes if nothing is selected.
- Drop image files onto the board to create image nodes.
- Images are stored as local browser data in IndexedDB.
- Right-click empty board space to create a text node.
- Double-click a text node to edit its content.
- Select nodes by clicking.
- Shift-click to multi-select.
- `Ctrl+A` selects all nodes.
- Delete or Backspace removes selected nodes.
- `Ctrl+C` copies selected nodes.
- `Ctrl+V` pastes copied nodes with an offset.
- Drag selected nodes with real-time direct manipulation.
- Scale selected nodes with the bottom-right handle.
- Move selected nodes through the visual layer stack.
- Create boards with `+`.
- Delete the selected board with `-`.
- Switch boards by clicking board tabs.
- Rename a board by double-clicking its tab.
- Scroll through many boards with the board-tab navigation strip.
- Desktop build runs as `GALBOARD` with installer-created Desktop and Start Menu shortcuts.

## Layering

Layer order is based on each block's local `layer` value.

- Earlier blocks render behind later blocks.
- Later blocks render in front.
- The layer menu appears when a node is right-clicked.

Layer controls:

- `To back`: sends selected nodes behind everything.
- `Back`: moves selected nodes one layer backward.
- `Front`: moves selected nodes one layer forward.
- `To front`: brings selected nodes above everything.

Repeated clicks continue moving nodes through the layer stack.

## Interaction Architecture

The app avoids React state updates during high-frequency node movement.

During node drag:

- pointer capture gives the dragged node ownership of the pointer
- DOM transforms are updated directly
- `translate3d(...) scale(...)` is used for GPU-friendly movement
- React state is committed only when the pointer interaction ends

During node scale:

- the same realtime direct-manipulation pattern is used
- scale is applied through `transform`
- final scale is committed once on pointer release

This keeps movement and scaling feeling immediate instead of laggy.

During board zoom and pan:

- browser zoom shortcuts are intercepted while GALBOARD is focused
- camera changes update local UI state immediately
- camera persistence is debounced so interaction stays responsive
- top UI remains fixed-size while the workspace zooms underneath

## Code Structure

Main files:

- `src/main.jsx`: React entrypoint.
- `src/App.jsx`: tiny shell that mounts the workspace through `useGalboard`.
- `electron/main.js`: Electron desktop entrypoint, app protocol, window setup, and desktop database IPC handlers.
- `electron/preload.cjs`: secure preload bridge exposing desktop database requests to the renderer.
- `scripts/afterPack.cjs`: post-packaging Windows executable icon/resource stamping with `rcedit`.
- `src/hooks/useGalboard.js`: controller between UI state and persistence.
- `src/components/Workspace.jsx`: board surface and interaction wiring.
- `src/components/BoardSwitcher.jsx`: local board switching and board creation.
- `src/components/ImageBlock.jsx`: image node rendering.
- `src/components/TextBlock.jsx`: text node rendering and edit mode.
- `src/services/galboardDb.js`: persistence adapter. Uses Electron IPC in desktop builds and IndexedDB in browser/dev builds.
- `src/styles.css`: document reset, app background, and transparent/dark scrollbar styling.

Models and interaction classes:

- `src/models/blockModels.js`: block operations such as selection, copy/paste, movement, scaling, layering, and text updates.
- `src/models/boardModels.js`: board creation, sorting, and offset updates.
- `src/models/interactionModels.js`: pointer delta tracking, realtime DOM-direct node dragging, and realtime DOM-direct node scaling.

## Persistence

In the browser/dev build, data is stored in the browser profile for the local site.

In the desktop build, data is stored as JSON in the Windows app data folder:

```text
%APPDATA%\GALBOARD\galboard-data.json
```

This avoids Electron IndexedDB startup failures in the installed Windows app.

Current IndexedDB database:

- database: `galboard`
- stores: `boards`, `blocks`

localStorage is only used for tiny metadata:

- `galboard_active_board`
- `galboard_indexeddb_migrated`

Older prototype keys are migrated once when present:

- `galboard_blocks`
- `galboard_offset`
- `galboard_images`
- `galboard_texts`

Each block can include:

- `id`
- `boardId`
- `type`
- `x`
- `y`
- `width`
- `height`
- `scale`
- `layer`
- `imageData` for image nodes
- `text` for text nodes
- `createdAt`
- `updatedAt`

Old blocks without `scale` default to `1`.

Each board can include:

- `id`
- `name`
- `createdAt`
- `updatedAt`
- `offset`
- `zoom`

The desktop JSON file keeps the same top-level model shape:

```json
{
  "boards": [],
  "blocks": []
}
```

## Dev Commands

Install dependencies:

```bash
npm install
```

Run dev server:

```bash
npm run dev -- --host 127.0.0.1
```

Open:

```text
http://localhost:5173/
```

Lint:

```bash
npm run lint
```

Build:

```bash
npm run build
```

Run the desktop app locally:

```bash
npm run desktop
```

Build a portable Windows executable:

```bash
npm run build:exe
```

Build the Windows installer:

```bash
npm run build:installer
```

The current installer is generated at:

```text
release/GALBOARD-Setup-0.0.0-x64.exe
```

The unpacked Electron app is generated at:

```text
release/win-unpacked/GALBOARD.exe
```

`release` is ignored by git because it contains generated desktop build artifacts.

## Desktop Packaging

Electron Builder is configured in `package.json`.

Current Windows packaging:

- target: NSIS installer, with portable build script still available
- architecture: `x64`
- product name: `GALBOARD`
- app id: `com.gal1.board`
- output folder: `release`
- installer artifact: `GALBOARD-Setup-${version}-${arch}.exe`
- executable name: `GALBOARD.exe`

Code signing auto-discovery is disabled in build scripts:

```bash
set CSC_IDENTITY_AUTO_DISCOVERY=false
```

Electron Builder's executable resource editing is disabled because the bundled `winCodeSign` helper fails on this Windows machine without symlink privileges. Instead, `scripts/afterPack.cjs` directly runs the local `rcedit.exe` from `electron-winstaller` to stamp the app icon and Windows version strings into `GALBOARD.exe`.

Current icon assets:

- `build/icon.ico`: Windows executable, installer, uninstaller, and shortcut icon source.
- `build/icon.png`: PNG app icon source.
- `public/favicon.ico`: browser/dev favicon.
- `public/favicon.png`: browser/dev favicon.

The icon source is the transparent GALBOARD logo image from the local design folder. Generated icon outputs preserve transparent corners/background.

The desktop window uses:

- hidden dark title bar
- GALBOARD icon
- internal `app://galboard` protocol
- `preload.cjs` bridge for desktop persistence

## Localhost Note

If the browser shows:

```text
ERR_CONNECTION_REFUSED
```

the Vite dev server is not running.

Start it again with:

```bash
npm run dev -- --host 127.0.0.1
```

The correct URL includes the port:

```text
http://localhost:5173/
```

Opening only `localhost` without `:5173` will not reach the Vite app.

## Current Verification

The project has been checked with:

```bash
npm run lint
npm run build
npm run build:installer
```

All commands passed after the latest changes.
