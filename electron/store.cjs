const fs = require("fs");
const path = require("path");
const { app } = require("electron");

// Your data is one file in the app's private data folder (per Windows user).
// No server, no password, nothing leaves your computer.
const dataFile = () => path.join(app.getPath("userData"), "daymark-data.json");
const backupFile = () => path.join(app.getPath("userData"), "daymark-data.backup.json");

const isValid = (d) => Array.isArray(d) && d.length > 0;

function loadTrackers() {
  for (const p of [dataFile(), backupFile()]) {
    try {
      const data = JSON.parse(fs.readFileSync(p, "utf8"));
      if (isValid(data)) return data;
    } catch {
      /* missing or damaged: try the backup next */
    }
  }
  return null;
}

function saveTrackers(trackers) {
  if (!isValid(trackers)) throw new Error("Refusing to save an empty list");
  const file = dataFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(trackers)); // write the new copy first...
  if (fs.existsSync(file)) fs.copyFileSync(file, backupFile()); // keep the last good one
  fs.renameSync(tmp, file); // ...then swap it in, so a crash can't leave a half-written file
}

module.exports = { loadTrackers, saveTrackers };
