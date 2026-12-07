"use client";

import { useEffect, useState } from "react";
import { sampleEvents, CalendarEvent, EventType, Repeat } from "./sampleEvents";
import "./calendar.css";

const STORAGE_KEY = "financeTracker.calendarEvents";
const REMIND_DAYS = 7; // remind about payments due in the next 7 days
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const TYPE_LABELS: Record<EventType, string> = {
  payday: "Payday",
  bill: "Bill",
  subscription: "Subscription",
};
const REPEAT_LABELS: Record<Repeat, string> = {
  none: "One time",
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
};

// ---------- date helpers (we use local dates as "YYYY-MM-DD" strings) ----------

function toKey(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function fromKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(d: Date, days: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

function daysBetween(a: Date, b: Date) {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86400000);
}

function prettyDate(key: string) {
  const d = fromKey(key);
  return `${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
}

// all dates (between start and end) when an event happens
function getOccurrences(ev: CalendarEvent, start: Date, end: Date): string[] {
  const first = fromKey(ev.date);
  const result: string[] = [];

  if (ev.repeat === "none") {
    if (first >= start && first <= end) result.push(ev.date);
    return result;
  }

  if (ev.repeat === "weekly" || ev.repeat === "biweekly") {
    const step = ev.repeat === "weekly" ? 7 : 14;
    let d = first;
    while (d < start) d = addDays(d, step);
    while (d <= end) {
      result.push(toKey(d));
      d = addDays(d, step);
    }
    return result;
  }

  // monthly: same day every month (or the last day if the month is shorter)
  const day = first.getDate();
  let y = start.getFullYear();
  let m = start.getMonth();
  while (new Date(y, m, 1) <= end) {
    const lastDay = new Date(y, m + 1, 0).getDate();
    const d = new Date(y, m, Math.min(day, lastDay));
    if (d >= first && d >= start && d <= end) result.push(toKey(d));
    m++;
    if (m === 12) {
      m = 0;
      y++;
    }
  }
  return result;
}

// all events between two dates, sorted by date
function eventsInRange(events: CalendarEvent[], start: Date, end: Date) {
  const list: { key: string; ev: CalendarEvent }[] = [];
  for (const ev of events) {
    for (const key of getOccurrences(ev, start, end)) list.push({ key, ev });
  }
  return list.sort((a, b) => a.key.localeCompare(b.key) || a.ev.title.localeCompare(b.ev.title));
}

const money = (n: number) => (n < 0 ? "-" : "") + "$" + Math.abs(n).toFixed(2);

// ---------- page ----------

const emptyForm = {
  title: "",
  amount: "",
  date: "",
  type: "bill" as EventType,
  repeat: "monthly" as Repeat,
};

export default function CalendarPage() {
  // today's date is set in the browser after the page loads
  const [today, setToday] = useState<Date | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>(sampleEvents);
  const [loaded, setLoaded] = useState(false);
  const [viewYear, setViewYear] = useState(0);
  const [viewMonth, setViewMonth] = useState(0);
  const [selectedKey, setSelectedKey] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // when the page opens: set today's date and load saved events
  useEffect(() => {
    const now = new Date();
    /* eslint-disable react-hooks/set-state-in-effect -- browser-only data is set after the first render */
    setToday(now);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedKey(toKey(now));
    setForm((f) => ({ ...f, date: toKey(now) }));
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setEvents(JSON.parse(saved));
    } catch {
      // keep demo events
    }
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // save events after every change
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    } catch {
      // page still works without saving
    }
  }, [events, loaded]);

  if (!today) {
    return (
      <div className="cal-page">
        <p>Loading calendar...</p>
      </div>
    );
  }

  const now = today;
  const todayKey = toKey(now);

  function showMessage(text: string) {
    setMessage(text);
    setTimeout(() => setMessage(""), 3000);
  }

  // ---------- month navigation ----------

  function changeMonth(step: number) {
    const d = new Date(viewYear, viewMonth + step, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }

  function goToToday() {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedKey(todayKey);
  }

  function selectDay(key: string) {
    setSelectedKey(key);
    const d = fromKey(key);
    if (d.getMonth() !== viewMonth) {
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
    if (editingId === null) setForm({ ...form, date: key });
  }

  // ---------- add / edit / delete ----------

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const amount = Number(form.amount);

    if (form.title.trim() === "") {
      setError("Please enter a title.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Amount must be a number greater than 0.");
      return;
    }
    if (form.date === "") {
      setError("Please choose a date.");
      return;
    }
    setError("");

    const data = {
      title: form.title.trim(),
      amount: Math.round(amount * 100) / 100,
      date: form.date,
      type: form.type,
      repeat: form.repeat,
    };

    if (editingId === null) {
      const nextId = events.length > 0 ? Math.max(...events.map((ev) => ev.eventId)) + 1 : 1;
      setEvents([...events, { eventId: nextId, ...data }]);
      showMessage(`"${data.title}" added to the calendar.`);
    } else {
      setEvents(events.map((ev) => (ev.eventId === editingId ? { ...ev, ...data } : ev)));
      setEditingId(null);
      showMessage(`"${data.title}" updated.`);
    }

    setSelectedKey(data.date);
    const d = fromKey(data.date);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setForm({ ...emptyForm, date: data.date });
  }

  function startEdit(ev: CalendarEvent) {
    setEditingId(ev.eventId);
    setForm({
      title: ev.title,
      amount: String(ev.amount),
      date: ev.date,
      type: ev.type,
      repeat: ev.repeat,
    });
    setError("");
    document.getElementById("event-form")?.scrollIntoView({ behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({ ...emptyForm, date: selectedKey });
    setError("");
  }

  function deleteEvent(ev: CalendarEvent) {
    if (!window.confirm(`Delete "${ev.title}" from the calendar?`)) return;
    setEvents(events.filter((item) => item.eventId !== ev.eventId));
    if (editingId === ev.eventId) cancelEdit();
    showMessage(`"${ev.title}" deleted.`);
  }

  function resetData() {
    if (!window.confirm("Reset the calendar to the demo events?")) return;
    setEvents(sampleEvents);
    cancelEdit();
    showMessage("Demo events restored.");
  }

  // ---------- data for the screen ----------

  // calendar grid: starts on Sunday before the 1st, ends on Saturday after the last day
  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const lastOfMonth = new Date(viewYear, viewMonth + 1, 0);
  const gridStart = addDays(firstOfMonth, -firstOfMonth.getDay());
  const gridEnd = addDays(lastOfMonth, 6 - lastOfMonth.getDay());

  const byDay: Record<string, CalendarEvent[]> = {};
  for (const { key, ev } of eventsInRange(events, gridStart, gridEnd)) {
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(ev);
  }

  const gridDays: Date[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) gridDays.push(d);

  // totals for the month we are looking at
  let monthIncome = 0;
  let monthBills = 0;
  for (const { ev } of eventsInRange(events, firstOfMonth, lastOfMonth)) {
    if (ev.type === "payday") monthIncome += ev.amount;
    else monthBills += ev.amount;
  }

  // next 30 days and reminders
  const upcoming = eventsInRange(events, now, addDays(now, 30));
  const dueSoon = upcoming.filter(
    ({ key, ev }) => ev.type !== "payday" && daysBetween(now, fromKey(key)) <= REMIND_DAYS
  );

  const selectedEvents = byDay[selectedKey] ?? eventsInRange(events, fromKey(selectedKey), fromKey(selectedKey)).map((x) => x.ev);

  function whenText(key: string) {
    const n = daysBetween(now, fromKey(key));
    if (n === 0) return "Today";
    if (n === 1) return "Tomorrow";
    return `In ${n} days`;
  }

  // sendReminder() from the class diagram: shows a browser notification if allowed
  async function sendReminder() {
    if (dueSoon.length === 0) {
      showMessage(`No payments due in the next ${REMIND_DAYS} days.`);
      return;
    }
    const text = dueSoon.map(({ key, ev }) => `${ev.title} ${money(ev.amount)} (${whenText(key).toLowerCase()})`).join(", ");

    if (typeof window === "undefined" || !("Notification" in window)) {
      showMessage("Browser notifications are not supported here. Check the reminder at the top of the page.");
      return;
    }
    let permission = Notification.permission;
    if (permission === "default") permission = await Notification.requestPermission();
    if (permission === "granted") {
      new Notification("Finance Tracker: payments due soon", { body: text });
      showMessage("Reminder sent.");
    } else {
      showMessage("Notifications are blocked in your browser. Check the reminder at the top of the page.");
    }
  }

  // ---------- page ----------

  return (
    <div className="cal-page">
      <header className="cal-header">
        <div>
          <h1>Financial Calendar</h1>
          <p>See your upcoming bills, paydays and subscription renewals.</p>
        </div>
        <div className="cal-header-buttons">
          <button className="cal-btn cal-btn-light" onClick={resetData}>Reset demo events</button>
          <button className="cal-btn cal-btn-dark" onClick={sendReminder}>Send me a reminder</button>
        </div>
      </header>

      {dueSoon.length > 0 && (
        <div className="cal-reminder" role="status">
          <strong>Reminder:</strong>{" "}
          {dueSoon.length === 1 ? "1 payment is" : `${dueSoon.length} payments are`} due in the next {REMIND_DAYS} days:{" "}
          {dueSoon.map(({ key, ev }, i) => (
            <span key={`${key}-${ev.eventId}`}>
              {i > 0 && ", "}
              {ev.title} <b>{money(ev.amount)}</b> ({whenText(key).toLowerCase()})
            </span>
          ))}
        </div>
      )}

      {message && <p className="cal-message" role="status">{message}</p>}

      {/* MONTH SUMMARY */}
      <section className="cal-summary">
        <div className="cal-card">
          <span>Paydays in {MONTH_NAMES[viewMonth]}</span>
          <strong className="cal-green">{money(monthIncome)}</strong>
        </div>
        <div className="cal-card">
          <span>Bills and subscriptions</span>
          <strong className="cal-red">{money(monthBills)}</strong>
        </div>
        <div className="cal-card cal-card-dark">
          <span>Left after bills</span>
          <strong>{money(monthIncome - monthBills)}</strong>
        </div>
      </section>

      <div className="cal-layout">
        {/* CALENDAR */}
        <section className="cal-box">
          <div className="cal-nav">
            <button className="cal-arrow" onClick={() => changeMonth(-1)} aria-label="Previous month">‹</button>
            <h2>{MONTH_NAMES[viewMonth]} {viewYear}</h2>
            <button className="cal-arrow" onClick={() => changeMonth(1)} aria-label="Next month">›</button>
            <button className="cal-btn cal-btn-light cal-today-btn" onClick={goToToday}>Today</button>
          </div>

          <div className="cal-grid">
            {DAY_NAMES.map((name) => (
              <div key={name} className="cal-day-name">{name}</div>
            ))}

            {gridDays.map((d) => {
              const key = toKey(d);
              const dayEvents = byDay[key] ?? [];
              let className = "cal-day";
              if (d.getMonth() !== viewMonth) className += " cal-other-month";
              if (key === todayKey) className += " cal-today";
              if (key === selectedKey) className += " cal-selected";

              return (
                <button key={key} className={className} onClick={() => selectDay(key)}>
                  <span className="cal-day-number">{d.getDate()}</span>
                  <span className="cal-chips">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <span key={ev.eventId} className={`cal-chip cal-${ev.type}`}>
                        {ev.title}
                      </span>
                    ))}
                    {dayEvents.length > 2 && <span className="cal-more">+{dayEvents.length - 2} more</span>}
                  </span>
                  <span className="cal-dots">
                    {dayEvents.map((ev) => (
                      <span key={ev.eventId} className={`cal-dot cal-${ev.type}`} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="cal-legend">
            <span><i className="cal-dot cal-payday" /> Payday</span>
            <span><i className="cal-dot cal-bill" /> Bill</span>
            <span><i className="cal-dot cal-subscription" /> Subscription</span>
          </div>
        </section>

        {/* SIDE PANEL */}
        <aside className="cal-side">
          <div className="cal-box">
            <h3>{selectedKey === todayKey ? "Today" : prettyDate(selectedKey)}</h3>
            {selectedEvents.length === 0 ? (
              <p className="cal-empty">Nothing on this day.</p>
            ) : (
              <ul className="cal-list">
                {selectedEvents.map((ev) => (
                  <li key={ev.eventId}>
                    <span className={`cal-dot cal-${ev.type}`} />
                    <span className="cal-list-title">
                      {ev.title}
                      <small>{TYPE_LABELS[ev.type]} · {REPEAT_LABELS[ev.repeat]}</small>
                    </span>
                    <span className={ev.type === "payday" ? "cal-green" : "cal-red"}>
                      {ev.type === "payday" ? "+" : "−"}{money(ev.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="cal-box">
            <h3>Upcoming (next 30 days)</h3>
            {upcoming.length === 0 ? (
              <p className="cal-empty">No upcoming events.</p>
            ) : (
              <ul className="cal-list">
                {upcoming.slice(0, 8).map(({ key, ev }) => (
                  <li key={`${key}-${ev.eventId}`}>
                    <span className={`cal-dot cal-${ev.type}`} />
                    <span className="cal-list-title">
                      {ev.title}
                      <small>{prettyDate(key)} · {whenText(key)}</small>
                    </span>
                    <span className={ev.type === "payday" ? "cal-green" : "cal-red"}>
                      {ev.type === "payday" ? "+" : "−"}{money(ev.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {upcoming.length > 8 && <p className="cal-note">+{upcoming.length - 8} more in the next 30 days</p>}
          </div>
        </aside>
      </div>

      {/* ADD / EDIT FORM */}
      <section id="event-form" className={editingId === null ? "cal-form-box" : "cal-form-box cal-editing"}>
        <h2>{editingId === null ? "Add an event" : "Edit event"}</h2>
        <form onSubmit={handleSubmit} className="cal-form">
          <label>
            Title
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Internet bill"
            />
          </label>
          <label>
            Amount ($)
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="0.00"
            />
          </label>
          <label>
            Date
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          <label>
            Type
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as EventType })}>
              <option value="bill">Bill</option>
              <option value="subscription">Subscription</option>
              <option value="payday">Payday</option>
            </select>
          </label>
          <label>
            Repeat
            <select value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value as Repeat })}>
              <option value="monthly">Every month</option>
              <option value="biweekly">Every 2 weeks</option>
              <option value="weekly">Every week</option>
              <option value="none">One time</option>
            </select>
          </label>
          <div className="cal-form-buttons">
            <button type="submit" className="cal-btn cal-btn-dark">
              {editingId === null ? "Add to calendar" : "Save changes"}
            </button>
            {editingId !== null && (
              <button type="button" className="cal-btn cal-btn-light" onClick={cancelEdit}>Cancel</button>
            )}
          </div>
        </form>
        {error && <p className="cal-error">{error}</p>}
      </section>

      {/* ALL EVENTS */}
      <section className="cal-box cal-all">
        <h2>All events</h2>
        {events.length === 0 ? (
          <p className="cal-empty">No events yet. Add your first bill or payday above.</p>
        ) : (
          <table className="cal-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Starts</th>
                <th>Repeat</th>
                <th className="cal-right">Amount</th>
                <th className="cal-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {[...events]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((ev) => (
                  <tr key={ev.eventId} className={editingId === ev.eventId ? "cal-row-editing" : ""}>
                    <td>{ev.title}</td>
                    <td><span className={`cal-tag cal-${ev.type}`}>{TYPE_LABELS[ev.type]}</span></td>
                    <td className="cal-nowrap">{ev.date}</td>
                    <td className="cal-nowrap">{REPEAT_LABELS[ev.repeat]}</td>
                    <td className={ev.type === "payday" ? "cal-right cal-green cal-bold" : "cal-right cal-red cal-bold"}>
                      {money(ev.amount)}
                    </td>
                    <td className="cal-right cal-actions">
                      <button onClick={() => startEdit(ev)}>Edit</button>
                      <button className="cal-delete" onClick={() => deleteEvent(ev)}>Delete</button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
