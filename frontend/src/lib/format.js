export function formatPrice(value) {
  const parsed = Number(value);
  if (value === null || value === undefined || value === "" || Number.isNaN(parsed)) {
    return "—";
  }
  return parsed.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatDateInZone(isoString, timezone, options) {
  if (!isoString || !timezone) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      ...options,
    }).format(new Date(isoString));
  } catch {
    return new Date(isoString).toLocaleString();
  }
}

function getZonedParts(date, timezone) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);

    return Object.fromEntries(
      parts
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, Number(part.value)])
    );
}

function getTimezoneOffsetMinutes(date, timezone) {
    const parts = getZonedParts(date, timezone);
    const zonedAsUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );
    return (zonedAsUtc - date.getTime()) / 60_000;
}

function formatTimezoneOffset(offsetMinutes) {
    const sign = offsetMinutes >= 0 ? "+" : "-";
    const absoluteMinutes = Math.abs(offsetMinutes);
    const hours = String(Math.floor(absoluteMinutes / 60)).padStart(2, "0");
    const minutes = String(absoluteMinutes % 60).padStart(2, "0");
    return `${sign}${hours}:${minutes}`;
}

export function formatDateTimeInZone(isoString, timezone) {
    if (!isoString || !timezone) return "";
    try {
      const parts = getZonedParts(new Date(isoString), timezone);
      return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}T${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
    } catch {
      return "";
    }
}

export function zonedDateTimeToIso(localDateTime, timezone) {
    const match =
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(localDateTime);
    if (!match) return null;

    const [, year, month, day, hour, minute] = match.map(Number);
    const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
    if (!Number.isFinite(targetUtc)) return null;

    try {
      let instant = targetUtc - getTimezoneOffsetMinutes(new Date(targetUtc), timezone) * 60_000;
      for (let iteration = 0; iteration < 3; iteration += 1) {
        const nextInstant =
          targetUtc -
          getTimezoneOffsetMinutes(new Date(instant), timezone) * 60_000;
        if (nextInstant === instant) break;
        instant = nextInstant;
      }

      const offsetMinutes = getTimezoneOffsetMinutes(
        new Date(instant),
        timezone
      );
      return `${localDateTime}:00${formatTimezoneOffset(offsetMinutes)}`;
    } catch {
      return null;
  }
}

export function formatEventDateTime(isoString, timezone) {
  if (!isoString || !timezone) return "—";
  const weekday = formatDateInZone(isoString, timezone, { weekday: "short" });
  const date = formatDateInZone(isoString, timezone, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = formatDateInZone(isoString, timezone, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${weekday}, ${date} · ${time} (${timezone})`;
}

export function isEventStarted(event, now = new Date()) {
  return new Date(event.dateTime) <= now;
}

export function isEventSoldOut(event) {
  return event.seatsAvailable <= 0;
}
