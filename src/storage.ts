import type { Tracker } from "./types";

// All saving and loading lives in this file.
// Today it uses the browser's localStorage. Later we swap the inside of these
// two functions for the database, and no screen needs to change.

const KEY = "daymark:trackers";

export async function loadTrackers(): Promise<Tracker[] | null> {
  try {
    const saved = localStorage.getItem(KEY);
    const parsed = saved ? JSON.parse(saved) : null;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveTrackers(trackers: Tracker[]): Promise<void> {
  try {
    localStorage.setItem(KEY, JSON.stringify(trackers));
  } catch {
    /* storage unavailable: the app keeps working in memory */
  }
}