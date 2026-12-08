export function localDate(value: string, zone: string) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zone, dateStyle: "short", timeStyle: "short" }).format(new Date(value)).replace(" ", "T");
}

export function utcDate(value: string, zone: string) {
  let candidate = Date.parse(value + ":00Z");
  if (!Number.isFinite(candidate)) throw new Error("Enter a valid date and time.");
  const target = candidate;
  for (let step = 0; step < 3; step++) {
    const rendered = Date.parse(localDate(new Date(candidate).toISOString(), zone) + ":00Z");
    if (rendered === target) return new Date(candidate).toISOString();
    candidate += target - rendered;
  }
  throw new Error("This local time is unavailable in the selected time zone.");
}

export function nextBusinessDay(now: Date, zone: string) {
  const localDay = localDate(now.toISOString(), zone).slice(0, 10);
  const date = new Date(localDay + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + 1);
  const next = date.toISOString().slice(0, 10);
  // A time zone can skip midnight during a daylight-saving transition.
  for (const time of ["00:00", "01:00", "02:00", "03:00"]) {
    try { return utcDate(next + "T" + time, zone); } catch {}
  }
  return utcDate(next + "T12:00", zone);
}
