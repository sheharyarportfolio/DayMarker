const { contextBridge, ipcRenderer } = require("electron");

// The only things the web page is allowed to ask for.
contextBridge.exposeInMainWorld("daymark", {
  loadTrackers: () => ipcRenderer.invoke("db:load"),
  saveTrackers: (trackers) => ipcRenderer.invoke("db:save", trackers),
});
