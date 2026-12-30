// The form always uses Moscow time, even on an administrator's device abroad.
export function moscowInput(instant: string | number) {
  return new Date(new Date(instant).getTime() + 3 * 3600000).toISOString().slice(0, 16);
}

export function moscowInstant(input: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) return null;
  const ms = Date.parse(`${input}:00+03:00`);
  if (!Number.isFinite(ms) || moscowInput(ms) !== input) return null;
  return new Date(ms).toISOString();
}

export function moscowLabel(instant: string) {
  const [day, time] = moscowInput(instant).split('T');
  return `${day.split('-').reverse().join('.')} · ${time} MSK`;
}
