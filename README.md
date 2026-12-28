# GALBOARD

A minimalist, local-first infinite visual workspace for creative thinking and visual organization.

Originally created by Galina Chudinova and modernized through AI-assisted software development.

## Features

- Infinite canvas with pan and zoom
- Image and editable text blocks
- Multiple boards, selection, scaling, layering, copy and paste
- Local storage without a required cloud account
- Windows desktop application built with React, Vite and Electron

## Windows installation

Development builds are available as installer artifacts from [GitHub Actions](https://github.com/galinachudinova-mvps/GALBOARD/actions). Download the artifact from a successful run, extract the ZIP and run the installer. Builds are not currently code-signed. Back up your boards before upgrading.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
npm run lint
npm run build
npm run desktop
```

On Windows, build the installer with:

```sh
npm run build:installer -- --publish never
```

The installer is generated under `release/`.

## Local data

The desktop app stores boards in `%APPDATA%/GALBOARD/galboard-data.json`. Close the application before copying this file for backup. Browser development uses IndexedDB. These stores are separate.

## Project status

Early development (0.1.x). Automated Windows builds are available; runtime performance, dependency security and release readiness are still being evaluated. No automatic updates are currently provided.

See [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) for historical architecture notes.
