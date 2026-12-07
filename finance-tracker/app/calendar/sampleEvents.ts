// CalendarEvent from our class diagram (eventId, title, date) + amount, type and repeat

export type EventType = "bill" | "payday" | "subscription";
export type Repeat = "none" | "weekly" | "biweekly" | "monthly";

export interface CalendarEvent {
  eventId: number;
  title: string;
  amount: number;
  type: EventType;
  date: string; // first date, like "2026-10-01"
  repeat: Repeat;
}

// demo events that match our sample transactions
export const sampleEvents: CalendarEvent[] = [
  { eventId: 1, title: "Part-time job", amount: 1450, type: "payday", date: "2026-10-01", repeat: "biweekly" },
  { eventId: 2, title: "Rent (shared apartment)", amount: 950, type: "bill", date: "2026-10-01", repeat: "monthly" },
  { eventId: 3, title: "Presto monthly pass", amount: 156, type: "bill", date: "2026-10-02", repeat: "monthly" },
  { eventId: 4, title: "Netflix", amount: 18.99, type: "subscription", date: "2026-10-05", repeat: "monthly" },
  { eventId: 5, title: "Spotify", amount: 11.99, type: "subscription", date: "2026-10-05", repeat: "monthly" },
  { eventId: 6, title: "Phone bill", amount: 55, type: "bill", date: "2026-10-10", repeat: "monthly" },
  { eventId: 7, title: "Gym membership", amount: 30, type: "subscription", date: "2026-10-20", repeat: "monthly" },
  { eventId: 8, title: "Credit card payment", amount: 120, type: "bill", date: "2026-10-25", repeat: "monthly" },
  { eventId: 9, title: "Tuition installment", amount: 1800, type: "bill", date: "2027-01-08", repeat: "none" },
];
