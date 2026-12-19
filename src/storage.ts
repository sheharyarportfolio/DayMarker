import type { Tracker } from "./types";

// All saving and loading lives in this file.
// - Inside the DAYMARK desktop app (Electron) it saves to a file in the app's data folder.
// - In a normal browser (npm run dev) it falls back to localStorage.

type DaymarkApi = {
  loadTrackers(): Promise<Tracker[] | null>;
  saveTrackers(trackers: Tracker[]): Promise<void>;
};

declare global {
  interface Window {
    daymark?: DaymarkApi;
  }
}

const KEY = "daymark:trackers";

export async function loadTrackers(): Promise<Tracker[] | null> {
  if (window.daymark) return window.daymark.loadTrackers(); // errors reach the screen
  try {
    const saved = localStorage.getItem(KEY);
    const parsed = saved ? JSON.parse(saved) : null;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

// Saves run one after another so they can never overwrite each other out of order.
let queue: Promise<void> = Promise.resolve();

export function saveTrackers(trackers: Tracker[]): Promise<void> {
  queue = queue.then(async () => {
    try {
      if (window.daymark) await window.daymark.saveTrackers(trackers);
      else localStorage.setItem(KEY, JSON.stringify(trackers));
    } catch (err) {
      console.error("DAYMARK: could not save", err);
    }
  });
  return queue;
}
