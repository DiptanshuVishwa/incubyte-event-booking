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
