/** Accepts 9:5-style input loosely, but requires a real 24h clock time: H:MM or HH:MM. */
const TIME_PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** Returns the time normalised to HH:MM, or null when the text is not a valid 24h time. */
export function normalizeTimeInput(text: string): string | null {
  const match = TIME_PATTERN.exec(text.trim());
  if (!match) {
    return null;
  }
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}
