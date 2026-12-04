// Server-side validation shared by mutations. The client validates too, but
// anything reaching the database must be checked here.

export const DEFAULT_THEME_COLOR = "#1e3a8a";
export const FREE_EVENT_LIMIT = 1;

export const CATEGORY_IDS = [
  "tech",
  "music",
  "sports",
  "art",
  "food",
  "business",
  "health",
  "education",
  "gaming",
  "networking",
  "outdoor",
  "community",
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export function cleanString(value, { field, min = 0, max = 500 }) {
  const trimmed = (value ?? "").trim();
  assert(
    trimmed.length >= min,
    min === 1 ? `${field} is required` : `${field} must be at least ${min} characters`
  );
  assert(trimmed.length <= max, `${field} must be at most ${max} characters`);
  return trimmed;
}

export function optionalString(value, opts) {
  if (value === undefined || value === null || value.trim() === "") {
    return undefined;
  }
  return cleanString(value, opts);
}

export function isValidEmail(email) {
  return EMAIL_RE.test(email);
}

export function isValidHexColor(color) {
  return HEX_COLOR_RE.test(color);
}

// Only allow http(s) links so a "venue" can't be a javascript: URL that runs
// when an attendee clicks "View on Map".
export function isSafeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function slugify(text) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 60) || "event"
  );
}

// Strip private fields before sending an event in public lists.
export function toPublicEvent(event) {
  if (event.locationType !== "online") return event;
  const { venue, ...rest } = event;
  return rest;
}
