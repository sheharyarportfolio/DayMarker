export type Mark = "done" | "missed" | "rest";

export type Tracker = {
  id: number;
  name: string;
  emoji: string;
  color: string;
  mode: string;
  start: string;
  target: string;
  marks: Record<string, Mark>;
  notes: Record<string, string>;
};
