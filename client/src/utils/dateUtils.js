// Format a UTC ISO date string into the user's local readable date & time
export function formatLocalDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

// Split a UTC ISO string into local YYYY-MM-DD and HH:mm for HTML date/time pickers
export function isoToLocalDateAndTime(isoString) {
  if (!isoString) return { date: '', time: '' };
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };

  const pad = (n) => String(n).padStart(2, '0');
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return { date, time };
}

// Convert local YYYY-MM-DD and HH:mm inputs into a UTC ISO string for the backend
export function localDateAndTimeToUtcIso(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  const localDate = new Date(`${dateStr}T${timeStr}:00`);
  if (Number.isNaN(localDate.getTime())) return null;
  return localDate.toISOString();
}

// Get today's local YYYY-MM-DD for date picker min attribute
export function getTodayLocalDate() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
