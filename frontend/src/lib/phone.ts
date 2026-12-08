/**
 * The first phone number in free text ("Coordinator Dana, emergency line (555) 010-2233"),
 * as a tel: link, or null. Seven or more digits, so dates and weights don't match.
 */
export function phoneLink(text: string | null | undefined): string | null {
  if (!text) return null;
  for (const m of text.matchAll(/\+?\d[\d\s().-]{5,}\d/g)) {
    const digits = m[0].replace(/[^\d+]/g, '');
    if (digits.replace('+', '').length >= 7) return `tel:${digits}`;
  }
  return null;
}
