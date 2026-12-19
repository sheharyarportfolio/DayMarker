import { useEffect, useState } from "react";
import type { Mark, Tracker } from "./types";
import { loadTrackers, saveTrackers } from "./storage";

// Local-time date helpers (fixes the UTC "wrong day" bug)
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = iso(new Date());
const dateShift = (s: string, n: number) => {
  const d = new Date(s + "T12:00:00");
  d.setDate(d.getDate() + n);
  return iso(d);
};
const dateLabel = (s: string) =>
  new Date(s + "T12:00:00").toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
const daysBetween = (a: string, b: string) =>
  Math.round((new Date(b + "T12:00:00").getTime() - new Date(a + "T12:00:00").getTime()) / 86400000);
const days = (from: string, count: number) =>
  Array.from({ length: count }, (_, i) => dateShift(from, i));

const initial: Tracker[] = [
  { id: 1, name: "Read 20 pages", emoji: "📚", color: "#397653", mode: "Combined", start: dateShift(today, -18), target: dateShift(today, 12), marks: {}, notes: {} },
  { id: 2, name: "Daily workout", emoji: "🏃", color: "#B77B3D", mode: "Streak", start: dateShift(today, -30), target: dateShift(today, 60), marks: {}, notes: {} },
  { id: 3, name: "Learn Python", emoji: "💻", color: "#6479B6", mode: "Countdown", start: dateShift(today, -8), target: dateShift(today, 22), marks: {}, notes: {} },
];

// Past days with no record count as missed until you edit them.
// Today and future days stay unrecorded until midnight passes.
const markOf = (t: Tracker, d: string): Mark | undefined =>
  t.marks[d] ?? (d >= t.start && d < today ? "missed" : undefined);

// A not-yet-marked today no longer resets the streak
function currentStreak(t: Tracker) {
  let n = 0;
  let i = markOf(t, today) ? 0 : 1;
  for (; i < 365; i++) {
    const s = markOf(t, dateShift(today, -i));
    if (s === "done") n++;
    else if (s === "rest") continue;
    else break;
  }
  return n;
}

function longestStreak(t: Tracker) {
  let best = 0,
    run = 0;
  const span = Math.min(730, Math.max(1, daysBetween(t.start, today) + 1));
  for (const d of days(dateShift(today, -(span - 1)), span)) {
    const s = markOf(t, d);
    if (s === "done") {
      run++;
      best = Math.max(best, run);
    } else if (s !== "rest") run = 0;
  }
  return best;
}

const baseCard =
  "rounded-2xl border border-[#e8ece7] bg-white p-5 shadow-[0_2px_12px_rgba(20,40,25,.03)]";
const EMOJIS = ["📚", "🏃", "💻", "🧘", "💧", "🥗", "😴", "✍️", "🎸", "🌱", "💰", "✳️"];
const COLORS = ["#397653", "#B77B3D", "#6479B6", "#A66D88", "#C25B56", "#3D8F9C"];
const MODE_INFO: Record<string, string> = {
  Combined: "Shows your streak and the days left until your target.",
  Streak: "Focuses on keeping a chain of days going. No countdown.",
  Countdown: "Focuses on the target date and how much time has passed.",
};
const timeElapsed = (t: Tracker) =>
  Math.min(100, Math.max(0, Math.round((daysBetween(t.start, today) / Math.max(1, daysBetween(t.start, t.target))) * 100)));

const DAYMARKApp = ({ initialTrackers }: { initialTrackers: Tracker[] }) => {
  const [trackers, setTrackers] = useState<Tracker[]>(initialTrackers);
  useEffect(() => {
    saveTrackers(trackers);
  }, [trackers]);

  // If the app stays open past midnight, reload so "today" and missed days update.
  // Data is already saved in localStorage, so nothing is lost.
  useEffect(() => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
    const id = window.setTimeout(() => window.location.reload(), next.getTime() - now.getTime());
    return () => window.clearTimeout(id);
  }, []);

  const [page, setPage] = useState("Dashboard");
  const [activeId, setActiveId] = useState(trackers[0].id);
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [filter, setFilter] = useState("all");
  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState(EMOJIS[0]);
  const [newColor, setNewColor] = useState(COLORS[0]);
  const [newMode, setNewMode] = useState("Combined");
  const [newTarget, setNewTarget] = useState(dateShift(today, 30));

  const active = trackers.find((t) => t.id === activeId) || trackers[0];
  const update = (id: number, fn: (t: Tracker) => Tracker) =>
    setTrackers((all) => all.map((t) => (t.id === id ? fn(t) : t)));
  const mark = (t: Tracker, d: string, s: Mark | undefined) =>
    update(t.id, (x) => {
      const marks = { ...x.marks };
      if (s) marks[d] = s;
      else delete marks[d];
      return { ...x, marks };
    });
  const saveNote = (t: Tracker, d: string, v: string) =>
    update(t.id, (x) => ({ ...x, notes: { ...x.notes, [d]: v } }));
  const openCreate = () => {
    setEditingId(null);
    setNewName("");
    setNewMode("Combined");
    setNewTarget(dateShift(today, 30));
    setNewEmoji(EMOJIS[trackers.length % EMOJIS.length]);
    setNewColor(COLORS[trackers.length % COLORS.length]);
    setModal(true);
  };
  const openEdit = (t: Tracker) => {
    setEditingId(t.id);
    setNewName(t.name);
    setNewMode(t.mode);
    setNewTarget(t.target);
    setNewEmoji(t.emoji);
    setNewColor(t.color);
    setModal(true);
  };
  const closeModal = () => {
    setModal(false);
    setEditingId(null);
    setConfirmDelete(false);
  };
  const removeTracker = (id: number) => {
    const rest = trackers.filter((t) => t.id !== id);
    if (rest.length === 0) return;
    setTrackers(rest);
    setActiveId(rest[0].id);
    setPage("Dashboard");
    closeModal();
  };

  const countDone = (t: Tracker) => Object.values(t.marks).filter((x) => x === "done").length;
  const done = trackers.reduce((n, t) => n + countDone(t), 0);
  const doneToday = trackers.filter((t) => t.marks[today] === "done").length;
  const daysLeftFor = (t: Tracker) => Math.max(0, daysBetween(today, t.target));
  const heatDays = days(dateShift(today, -181), 182);
  const statusColor = (s?: Mark) =>
    s === "done" ? "#3d8959" : s === "missed" ? "#d76c63" : s === "rest" ? "#e6b65f" : "#e9eee9";
  const go = (p: string, t?: Tracker) => {
    if (t) setActiveId(t.id);
    setPage(p);
  };

  const statusButtons = (t: Tracker, d: string, withClear: boolean) => (
    <div className="flex flex-wrap gap-2">
      <button onClick={() => mark(t, d, "done")} className={"rounded-lg px-3 py-2 text-xs " + (markOf(t, d) === "done" ? "bg-[#e5f2e8] text-[#2e6b4f]" : "bg-[#f4f6f3] text-[#6d796f]")}>✓ Done</button>
      <button onClick={() => mark(t, d, "missed")} className={"rounded-lg px-3 py-2 text-xs " + (markOf(t, d) === "missed" ? "bg-[#fae9e7] text-[#b94e47]" : "bg-[#f4f6f3] text-[#6d796f]")}>× Missed</button>
      <button onClick={() => mark(t, d, "rest")} className={"rounded-lg px-3 py-2 text-xs " + (markOf(t, d) === "rest" ? "bg-[#fbf1dc] text-[#936a20]" : "bg-[#f4f6f3] text-[#6d796f]")}>Rest</button>
      {withClear && <button onClick={() => mark(t, d, undefined)} className="rounded-lg bg-[#f4f6f3] px-3 py-2 text-xs text-[#6d796f]">{d < today ? "Reset to missed" : "Clear"}</button>}
    </div>
  );

  const todayMark = (t: Tracker) => (t.marks[today] === "done" ? "✓" : "—");
  const cardStats = (t: Tracker): [string, string][] =>
    t.mode === "Streak"
      ? [[String(currentStreak(t)), "Current streak"], [String(longestStreak(t)), "Best streak"], [todayMark(t), "Today"]]
      : t.mode === "Countdown"
      ? [[String(daysLeftFor(t)), "Days remaining"], [timeElapsed(t) + "%", "Time elapsed"], [todayMark(t), "Today"]]
      : [[String(currentStreak(t)), "Current streak"], [String(daysLeftFor(t)), "Days remaining"], [todayMark(t), "Today"]];

  const card = (t: Tracker) => (
    <article key={t.id} className={baseCard + " min-w-0"}>
      <div className="flex items-center justify-between gap-3">
        <button className="flex min-w-0 items-center gap-3 text-left" onClick={() => go("Overview", t)}>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl" style={{ background: t.color + "18" }}>{t.emoji}</span>
          <span className="min-w-0">
            <b className="block truncate text-[15px] text-[#1d2a21]">{t.name}</b>
            <small className="text-xs text-[#89938b]">{t.mode} tracker</small>
          </span>
        </button>
        <button aria-label="Open tracker calendar" title="Open calendar" onClick={() => go("Tracker calendar", t)} className="rounded-lg border border-[#e8ece7] px-3 py-2 text-[#56715d] hover:bg-[#f4f8f3]">▦</button>
      </div>
      <div className="my-5 grid grid-cols-3 gap-2">
        {cardStats(t).map(([v, l]) => (
          <div key={l}><b className="block text-2xl text-[#203428]">{v}</b><small className="text-[11px] text-[#89938b]">{l}</small></div>
        ))}
      </div>
      {t.mode !== "Streak" && (
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[#e9eee9]" title={timeElapsed(t) + "% of the time to your target has passed"}>
          <div className="h-full rounded-full" style={{ width: timeElapsed(t) + "%", background: t.color }} />
        </div>
      )}
      <div className="flex items-center justify-between text-[11px] text-[#89938b]"><span>LAST 6 MONTHS</span><span>{countDone(t)} completed</span></div>
      <div className="mt-2 grid grid-cols-[repeat(26,minmax(0,1fr))] gap-[3px]">
        {heatDays.map((d) => (
          <button
            key={d}
            title={dateLabel(d) + " · " + (markOf(t, d) || "Unrecorded")}
            onClick={() => {
              setActiveId(t.id);
              setDate(d);
              setMonth(d.slice(0, 7));
              setPage("Tracker calendar");
            }}
            className="aspect-square rounded-[2px] hover:ring-2 hover:ring-[#7ba889]"
            style={{ background: statusColor(markOf(t, d)), opacity: d > today ? 0.35 : 1 }}
          />
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-[#edf0ec] pt-3 text-xs">
        <span className="text-[#89938b]">Target · {dateLabel(t.target)}</span>
        <button onClick={() => go("Overview", t)} className="font-semibold text-[#397653]">View progress →</button>
      </div>
    </article>
  );

  const monthStart = month + "-01";
  const first = new Date(monthStart + "T12:00:00");
  const offset = (first.getDay() + 6) % 7;
  const calDays = days(dateShift(monthStart, -offset), 42);
  const monthChange = (n: number) => {
    const d = new Date(month + "-01T12:00:00");
    d.setMonth(d.getMonth() + n);
    setMonth(iso(d).slice(0, 7));
  };
  const stat = (label: string, value: string, sub: string) => (
    <div className={baseCard}>
      <small className="text-[10px] font-bold tracking-[.12em] text-[#89938b]">{label}</small>
      <b className="mt-2 block text-2xl text-[#1e3325]">{value}</b>
      <span className="text-xs text-[#89938b]">{sub}</span>
    </div>
  );
  const calTrackers =
    page === "Tracker calendar" ? [active] : trackers.filter((t) => filter === "all" || String(t.id) === filter);

  return (
    <div className="min-h-screen bg-[#f6f8f5] text-[#1c2a20] md:flex">
      <aside className="hidden w-[238px] shrink-0 flex-col border-r border-[#e7ece6] bg-white px-5 py-7 md:flex">
        <div className="mb-12 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#2e6b4f] text-xl font-bold text-white">d</span>
          <span className="font-extrabold tracking-[.12em]">DAYMARK<small className="block text-[10px] font-normal tracking-normal text-[#89938b]">Make each day count</small></span>
        </div>
        <small className="mb-3 text-[10px] font-bold tracking-[.15em] text-[#a0aaa2]">WORKSPACE</small>
        {["Dashboard", "Calendar", "Streaks"].map((p, i) => (
          <button key={p} onClick={() => setPage(p)} className={"mb-1 flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm " + (page === p ? "bg-[#eaf3ec] font-semibold text-[#2e6b4f]" : "text-[#657168] hover:bg-[#f6f8f5]")}>
            <span>{["⌂", "▦", "◷"][i]}</span>{p}
          </button>
        ))}
        <small className="mb-3 mt-9 text-[10px] font-bold tracking-[.15em] text-[#a0aaa2]">YOUR TRACKERS</small>
        {trackers.map((t) => (
          <button key={t.id} onClick={() => go("Overview", t)} className="mb-2 flex items-center gap-3 truncate rounded-lg px-2 py-2 text-left text-xs text-[#647067]">
            <i className="h-2 w-2 rounded-full" style={{ background: t.color }} />{t.name}
          </button>
        ))}
        <button onClick={openCreate} className="mt-3 rounded-xl border border-dashed border-[#cbd8cc] py-3 text-sm font-semibold text-[#397653]">＋ New tracker</button>
        <div className="mt-auto flex items-center gap-3 border-t border-[#edf0ec] pt-5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#e5eee6] font-bold text-[#397653]">S</span>
          <span className="text-xs font-semibold">My workspace<small className="block font-normal text-[#89938b]">Personal account</small></span>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-[1500px] px-4 pb-24 pt-5 sm:px-7 md:px-9 md:pb-10 md:pt-9">
        <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-bold tracking-[.16em] text-[#8b978d]">DAYMARK / {page.toUpperCase()}</div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1d2b21]">{page === "Overview" ? active.name : page}</h1>
            <p className="mt-1 text-sm text-[#7c887f]">
              {page === "Dashboard" ? "A little progress, every day." : page === "Calendar" ? "Your activity across every tracker." : page === "Streaks" ? "Your current and longest streaks, clearly tracked." : "Your progress, at a glance."}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-white px-4 py-2 text-xs text-[#748076] sm:block">◷ {dateLabel(today)}</span>
            <button onClick={openCreate} className="rounded-xl bg-[#2e6b4f] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#24583f]">＋ Create tracker</button>
          </div>
        </header>

        {page === "Dashboard" && (
          <>
            <section className="mb-9 grid grid-cols-2 gap-3 xl:grid-cols-4">
              {stat("ACTIVE TRACKERS", String(trackers.length), "Keep showing up")}
              {stat("COMPLETED DAYS", String(done), "Across all trackers")}
              {stat("DONE TODAY", doneToday + " / " + trackers.length, "Today's progress")}
              {stat("DAILY INTENTION", "One day", "Focus on today")}
            </section>
            <div className="mb-4 flex items-end justify-between">
              <div><h2 className="text-xl font-bold">Your trackers</h2><p className="mt-1 text-sm text-[#89938b]">Each journey has its own rhythm.</p></div>
              <button onClick={() => setPage("Streaks")} className="text-sm font-semibold text-[#397653]">View streaks →</button>
            </div>
            <section className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              {trackers.map(card)}
              <button onClick={openCreate} className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#cbd8cc] bg-[#fbfcfa] text-center hover:bg-white">
                <span className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-[#eaf3ec] text-2xl text-[#397653]">＋</span>
                <b className="text-sm">Create a new tracker</b>
                <small className="mt-1 text-xs text-[#89938b]">Start a fresh goal or challenge</small>
              </button>
            </section>
            <section className="mt-6 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
              <div className={baseCard}>
                <h3 className="font-bold">Today's check-in</h3>
                <p className="mb-4 mt-1 text-xs text-[#89938b]">Mark what happened today. Notes are optional.</p>
                {trackers.map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0ec] py-3">
                    <span className="text-sm">{t.emoji}　{t.name}</span>
                    {statusButtons(t, today, false)}
                  </div>
                ))}
              </div>
              <div className={baseCard + " flex flex-col justify-center bg-[#edf5ee]"}>
                <span className="text-[10px] font-bold tracking-[.15em] text-[#63836b]">✳ TODAY'S REMINDER</span>
                <h3 className="mt-3 text-xl font-semibold leading-snug">Consistency is built in the ordinary moments.</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#6d7c70]">You don't need a perfect day. You just need a day you showed up for.</p>
              </div>
            </section>
          </>
        )}

        {page === "Overview" && (
          <>
            <div className={baseCard + " mb-5 flex flex-wrap items-center justify-between gap-4"}>
              <div className="flex items-center gap-4">
                <span className="grid h-14 w-14 place-items-center rounded-2xl text-2xl" style={{ background: active.color + "18" }}>{active.emoji}</span>
                <div>
                  <span className="rounded-full bg-[#e8f3e9] px-2 py-1 text-[9px] font-bold tracking-wider text-[#397653]">ACTIVE TRACKER</span>
                  <h2 className="mt-2 text-xl font-bold">{active.name}</h2>
                  <p className="text-xs text-[#89938b]">Started {dateLabel(active.start)} · Target {dateLabel(active.target)}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openEdit(active)} className="rounded-xl border border-[#dce5dc] bg-white px-4 py-3 text-sm font-semibold text-[#397653]">Edit tracker</button>
                <button onClick={() => { setMonth(date.slice(0, 7)); setPage("Tracker calendar"); }} className="rounded-xl bg-[#2e6b4f] px-4 py-3 text-sm font-semibold text-white">Open calendar</button>
              </div>
            </div>
            <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
              {active.mode === "Countdown" ? stat("DAYS REMAINING", String(daysLeftFor(active)), "Until target date") : stat("CURRENT STREAK", currentStreak(active) + " days", "Consecutive completed days")}
              {active.mode === "Countdown" ? stat("TIME ELAPSED", timeElapsed(active) + "%", "Of the way to your target") : active.mode === "Streak" ? stat("LONGEST STREAK", longestStreak(active) + " days", "Your personal best") : stat("DAYS REMAINING", String(daysLeftFor(active)), "Until target date")}
              {stat("COMPLETED", String(countDone(active)), "Recorded completed days")}
              {stat("DAILY NOTES", String(Object.keys(active.notes).filter((k) => active.notes[k]).length), "Reflections saved")}
            </div>
            <div className="mb-3"><h2 className="text-xl font-bold">Activity history</h2><p className="text-sm text-[#89938b]">Select a square to open that date in the calendar.</p></div>
            {card(active)}
          </>
        )}

        {(page === "Calendar" || page === "Tracker calendar") && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-lg font-bold">{page === "Calendar" ? "All trackers" : active.name}</h2><p className="text-xs text-[#89938b]">Choose a date to review or update its record.</p></div>
              <div className="flex items-center gap-3">
                <button aria-label="Previous month" onClick={() => monthChange(-1)} className="rounded-lg border bg-white px-3 py-2">‹</button>
                <b className="min-w-36 text-center text-sm">{new Date(month + "-01T12:00:00").toLocaleDateString(undefined, { month: "long", year: "numeric" })}</b>
                <button aria-label="Next month" onClick={() => monthChange(1)} className="rounded-lg border bg-white px-3 py-2">›</button>
              </div>
            </div>
            {page === "Calendar" && (
              <div className="mb-4 flex flex-wrap gap-2">
                <button onClick={() => setFilter("all")} className={"rounded-full px-3 py-2 text-xs " + (filter === "all" ? "bg-[#2e6b4f] text-white" : "bg-white")}>All trackers</button>
                {trackers.map((t) => (
                  <button key={t.id} onClick={() => setFilter(String(t.id))} className={"rounded-full px-3 py-2 text-xs " + (filter === String(t.id) ? "bg-[#2e6b4f] text-white" : "bg-white")}>{t.emoji} {t.name}</button>
                ))}
              </div>
            )}
            <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
              <section className={baseCard}>
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold tracking-wider text-[#9aa39c]">
                  {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((x) => <span key={x} className="py-2">{x}</span>)}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {calDays.map((d) => (
                    <button key={d} onClick={() => setDate(d)} className={"min-h-[66px] rounded-xl border p-1 text-left sm:min-h-[82px] " + (d.slice(0, 7) !== month ? "border-transparent opacity-35" : "border-[#edf0ec]") + " " + (date === d ? "ring-2 ring-[#397653]" : "")}>
                      <span className="pl-1 text-xs">{Number(d.slice(8))}</span>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {calTrackers.map((t) => (
                          <i key={t.id} className="h-2 w-2 rounded-full" style={{ background: statusColor(markOf(t, d)) }} title={t.name + " " + (markOf(t, d) || "unrecorded")} />
                        ))}
                      </div>
                      {d === today && <small className="pl-1 text-[9px] font-semibold text-[#397653]">Today</small>}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-4 border-t pt-4 text-[11px] text-[#778379]">
                  <span>🟢 Completed</span><span>🔴 Missed</span><span>🟡 Rest day</span><span>⚪ Unrecorded</span>
                </div>
              </section>
              <section className={baseCard}>
                <span className="text-[10px] font-bold tracking-widest text-[#8b978d]">DAY DETAILS</span>
                <h3 className="mb-4 mt-2 text-lg font-bold">{dateLabel(date)}</h3>
                {calTrackers.map((t) => (
                  <div key={t.id} className="mb-5 border-t border-[#edf0ec] pt-4">
                    <b className="text-sm">{t.emoji} {t.name}</b>
                    <div className="my-3">{statusButtons(t, date, true)}</div>
                    <textarea
                      value={t.notes[date] || ""}
                      onChange={(e) => saveNote(t, date, e.target.value)}
                      placeholder="Add a reflection for this day… (saved automatically)"
                      className="min-h-24 w-full resize-y rounded-xl border border-[#e5ebe5] bg-[#fbfcfa] p-3 text-sm outline-none focus:border-[#80a58a]"
                    />
                  </div>
                ))}
              </section>
            </div>
          </>
        )}

        {page === "Streaks" && (
          <>
            <section className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-3">
              {stat("ACTIVE TRACKERS", String(trackers.length), "Your ongoing goals")}
              {stat("LONGEST STREAK", Math.max(0, ...trackers.map(longestStreak)) + " days", "Your personal best")}
              {stat("COMPLETED DAYS", String(done), "Across all trackers")}
            </section>
            <div className={baseCard}>
              <div className="mb-5"><h2 className="text-lg font-bold">Your streaks</h2><p className="mt-1 text-sm text-[#89938b]">See how consistently you've shown up for each goal.</p></div>
              {trackers.map((t) => (
                <div key={t.id} className="mb-4 rounded-xl border border-[#edf0ec] p-4 last:mb-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3"><span className="text-xl">{t.emoji}</span><div><b className="text-sm">{t.name}</b><small className="block text-xs text-[#89938b]">Started {dateLabel(t.start)}</small></div></div>
                    <button onClick={() => go("Overview", t)} className="text-xs font-semibold text-[#397653]">View tracker →</button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg bg-[#f5f8f4] p-3"><b className="block text-2xl text-[#2e6b4f]">{currentStreak(t)} days</b><small className="text-xs text-[#89938b]">Current streak</small></div>
                    <div className="rounded-lg bg-[#f5f8f4] p-3"><b className="block text-2xl text-[#2e6b4f]">{longestStreak(t)} days</b><small className="text-xs text-[#89938b]">Longest streak</small></div>
                    <div className="rounded-lg bg-[#f5f8f4] p-3"><b className="block text-2xl text-[#2e6b4f]">{countDone(t)}</b><small className="text-xs text-[#89938b]">Total completed days</small></div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <footer className="mt-10 border-t border-[#e7ece6] pt-5 text-[10px] tracking-widest text-[#a0aaa2]">DAYMARK <span className="ml-2 tracking-normal">Small steps. Meaningful progress.</span></footer>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-20 grid grid-cols-4 border-t border-[#e7ece6] bg-white/95 px-2 py-2 backdrop-blur md:hidden">
        {["Dashboard", "Calendar", "Streaks", "Create"].map((p, i) => (
          <button key={p} onClick={() => (p === "Create" ? openCreate() : setPage(p))} className={"flex flex-col items-center gap-1 py-1 text-xs " + (page === p ? "font-bold text-[#2e6b4f]" : "text-[#849087]")}>
            <span className="text-lg">{["⌂", "▦", "◷", "＋"][i]}</span><small>{p}</small>
          </button>
        ))}
      </nav>

      {modal && (
        <div className="fixed inset-0 z-30 flex overflow-y-auto overscroll-contain bg-[#15251b]/40 p-3 sm:p-4" onClick={closeModal}>
          <div onClick={(e) => e.stopPropagation()} className="m-auto w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-widest text-[#397653]">{editingId ? "EDIT TRACKER" : "NEW JOURNEY"}</span>
              <button aria-label="Close" onClick={closeModal} className="text-2xl text-[#879187]">×</button>
            </div>
            <h2 className="mt-2 text-2xl font-bold">{editingId ? "Edit tracker" : "Create a tracker"}</h2>
            <p className="mb-5 mt-1 text-sm text-[#89938b]">{editingId ? "Update the details for this goal." : "Set a name and a target date for your goal."}</p>
            <label className="mb-4 block text-xs font-semibold">Tracker name
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Read every day" className="mt-2 w-full rounded-xl border border-[#e2e9e2] p-3 text-sm outline-none focus:border-[#80a58a]" />
            </label>
            <label className="mb-4 block text-xs font-semibold">Tracking mode
              <select value={newMode} onChange={(e) => setNewMode(e.target.value)} className="mt-2 w-full rounded-xl border border-[#e2e9e2] bg-white p-3 text-sm">
                <option>Combined</option><option>Streak</option><option>Countdown</option>
              </select>
              <span className="mt-1 block text-[11px] font-normal text-[#89938b]">{MODE_INFO[newMode]}</span>
            </label>
            <div className="mb-4">
              <span className="text-xs font-semibold">Emoji</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {EMOJIS.map((e) => (
                  <button key={e} type="button" aria-label={"Emoji " + e} onClick={() => setNewEmoji(e)} className={"grid h-10 w-10 place-items-center rounded-xl border text-lg " + (newEmoji === e ? "border-[#397653] bg-[#eaf3ec]" : "border-[#e2e9e2] bg-white")}>{e}</button>
                ))}
              </div>
            </div>
            <div className="mb-4">
              <span className="text-xs font-semibold">Color</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button key={c} type="button" aria-label={"Color " + c} onClick={() => setNewColor(c)} className={"h-8 w-8 rounded-full ring-offset-2 " + (newColor === c ? "ring-2 ring-[#1d2b21]" : "")} style={{ background: c }} />
                ))}
              </div>
            </div>
            <label className="mb-5 block text-xs font-semibold">Target date
              <input type="date" min={today} value={newTarget} onChange={(e) => setNewTarget(e.target.value)} className="mt-2 w-full rounded-xl border border-[#e2e9e2] p-3 text-sm" />
            </label>
            <button
              disabled={!newName.trim() || !newTarget}
              onClick={() => {
                if (editingId !== null) {
                  update(editingId, (x) => ({ ...x, name: newName.trim(), mode: newMode, target: newTarget, emoji: newEmoji, color: newColor }));
                } else {
                  const t: Tracker = {
                    id: Date.now(),
                    name: newName.trim(),
                    emoji: newEmoji,
                    color: newColor,
                    mode: newMode,
                    start: today,
                    target: newTarget,
                    marks: {},
                    notes: {},
                  };
                  setTrackers((all) => [...all, t]);
                  setActiveId(t.id);
                  setPage("Overview");
                }
                setNewName("");
                closeModal();
              }}
              className="w-full rounded-xl bg-[#2e6b4f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-40"
            >
              {editingId ? "Save changes" : "Create tracker"}
            </button>
            {editingId !== null && trackers.length > 1 && (
              <div className="mt-4 border-t border-[#edf0ec] pt-4">
                {!confirmDelete ? (
                  <button onClick={() => setConfirmDelete(true)} className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-[#b94e47] hover:bg-[#fae9e7]">Delete tracker</button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="flex-1 text-xs text-[#6d796f]">Delete this tracker and all its marks and notes?</span>
                    <button onClick={() => setConfirmDelete(false)} className="rounded-lg bg-[#f4f6f3] px-3 py-2 text-xs">Keep</button>
                    <button onClick={() => removeTracker(editingId)} className="rounded-lg bg-[#b94e47] px-3 py-2 text-xs font-semibold text-white">Delete</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Loads saved data first, then shows the app.
export const DAYMARKDesktopAndMobileApp = () => {
  const [initialTrackers, setInitialTrackers] = useState<Tracker[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadTrackers()
      .then((saved) => setInitialTrackers(saved ?? initial))
      .catch((e) => setError(String(e?.message ?? e)));
  }, []);
  if (error)
    return (
      <div className="grid min-h-screen place-items-center bg-[#f6f8f5] p-6">
        <div className={baseCard + " max-w-md"}>
          <h2 className="font-bold">Couldn't load your data</h2>
          <p className="mt-2 break-words text-sm text-[#6d796f]">{error}</p>
          <p className="mt-3 text-xs text-[#89938b]">Close DAYMARK and open it again. If this keeps happening, your data file is in the app data folder (daymark-data.json, with a .backup copy next to it).</p>
        </div>
      </div>
    );
  if (!initialTrackers)
    return <div className="grid min-h-screen place-items-center bg-[#f6f8f5] text-sm text-[#89938b]">Loading…</div>;
  return <DAYMARKApp initialTrackers={initialTrackers} />;
};
