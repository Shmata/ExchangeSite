/**
 * URL-safe slug generator that keeps Persian/Arabic letters intact
 * and falls back to a timestamp when nothing printable remains.
 */
export function slugify(value) {
  const text = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\u200c\u200f\u200e]/g, '-')
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return text || `item-${Date.now()}`;
}

/** Ensures uniqueness by appending `-2`, `-3`, ... when `exists(slug)` is true. */
export function uniqueSlug(base, exists) {
  const root = slugify(base);
  let candidate = root;
  let counter = 2;
  while (exists(candidate)) {
    candidate = `${root}-${counter}`;
    counter += 1;
  }
  return candidate;
}
