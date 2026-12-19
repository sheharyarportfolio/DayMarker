const path = require("path");
const { app, BrowserWindow, ipcMain } = require("electron");
const store = require("./store.cjs");

const isDev = process.env.ELECTRON_DEV === "1";
let win;

// Only one DAYMARK at a time, so two windows can't overwrite each other's data.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  function createWindow() {
    win = new BrowserWindow({
      width: 1280,
      height: 820,
      minWidth: 420,
      minHeight: 600,
      backgroundColor: "#f6f8f5",
      title: "DAYMARK",
      icon: path.join(__dirname, "..", "build", "icon.png"),
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" })); // no pop-up windows
    if (isDev) win.loadURL("http://localhost:5173");
    else win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }

  ipcMain.handle("db:load", () => store.loadTrackers());
  ipcMain.handle("db:save", (_event, trackers) => store.saveTrackers(trackers));

  app.whenReady().then(createWindow);
  app.on("window-all-closed", () => app.quit());
}
