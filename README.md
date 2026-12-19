# DAYMARK

Habit and goal tracker. Vite + React + TypeScript + Tailwind, packaged as a desktop app with Electron.

## Where your data lives
In the desktop app, data is saved in `daymark-data.json` inside the app's private data folder
(Windows: `%APPDATA%`, in a folder named after the app). The previous save is kept as
`daymark-data.backup.json`. There is no server, no database and no password.
In a normal browser (`npm run dev`) it falls back to localStorage.

## Run in development
```
npm install
npm run electron:dev
```

## Build the Windows installer
```
npm run dist:win
```
The installer is created in the `release` folder.
