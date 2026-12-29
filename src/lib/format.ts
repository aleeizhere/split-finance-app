import type { Currency } from "@/lib/types";

/** "chase debit" -> "Chase Debit" (the server stores account names lowercase). */
export function titleCase(text: string) {
  return text.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
}

const number = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Symbols that are words ("Rs", "AED") get a space, "$" and "€" don't. */
function prefix(currency: Pick<Currency, "symbol">) {
  return /\p{L}$/u.test(currency.symbol) ? `${currency.symbol} ` : currency.symbol;
}

export function formatMoney(amount: number | string, currency: Pick<Currency, "symbol">) {
  const value = Number(amount);
  const sign = value < 0 ? "−" : "";
  return `${sign}${prefix(currency)}${number.format(Math.abs(value))}`;
}

/** Like formatMoney, but money in gets a "+" too. */
export function formatSignedMoney(amount: number, currency: Pick<Currency, "symbol">) {
  return `${amount > 0 ? "+" : ""}${formatMoney(amount, currency)}`;
}

/** Amount split for display: big whole part, smaller cents. */
export function moneyParts(amount: number, currency: Pick<Currency, "symbol">) {
  const [whole, cents] = number.format(Math.abs(amount)).split(".");
  return { prefix: `${amount < 0 ? "−" : ""}${prefix(currency)}`, whole, cents };
}

const dayFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short",
});
const dayWithYearFormat = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "Today", "Yesterday", "Mon, Dec 14", or with the year when it isn't this year. */
export function dayLabel(iso: string, now = new Date()) {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.getFullYear() === now.getFullYear()
    ? dayFormat.format(date)
    : dayWithYearFormat.format(date);
}

export function timeLabel(iso: string) {
  return timeFormat.format(new Date(iso));
}

/** The current calendar month in the user's timezone: from its start up to the next one's. */
export function thisMonth(now = new Date()) {
  return {
    from: new Date(now.getFullYear(), now.getMonth(), 1),
    to: new Date(now.getFullYear(), now.getMonth() + 1, 1),
  };
}

/** The day `date` falls on in the user's timezone: from its start up to the next one's. */
export function dayRange(date = new Date()) {
  return {
    from: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
    to: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1),
  };
}

/** ISO (or now) -> the local "YYYY-MM-DDTHH:mm" a datetime-local input wants. */
export function toLocalInput(iso?: string) {
  const date = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
