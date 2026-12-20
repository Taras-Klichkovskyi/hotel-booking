// Робота з датами у форматі YYYY-MM-DD (без часових поясів).
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 24 * 60 * 60 * 1000;

export function isValidDate(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function toUtc(s) {
  return new Date(`${s}T00:00:00Z`).getTime();
}

export function nightsBetween(checkIn, checkOut) {
  return Math.round((toUtc(checkOut) - toUtc(checkIn)) / DAY);
}

export function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(s, n) {
  return new Date(toUtc(s) + n * DAY).toISOString().slice(0, 10);
}

// Інтервали [aIn, aOut) та [bIn, bOut) перетинаються? День виїзду може бути днем заїзду іншого гостя.
export function rangesOverlap(aIn, aOut, bIn, bOut) {
  return aIn < bOut && bIn < aOut;
}
