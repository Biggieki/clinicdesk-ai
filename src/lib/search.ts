const digitsOnly = (value: string) => value.replace(/\D/g, "");

/**
 * Shared search rule for every list in the app (patients, doctors, staff).
 *
 * Every word typed must match something. A word matches when it appears in
 * one of the `texts` (case-insensitive), or when its digits appear in one of
 * the `phones` ignoring spaces, dashes and brackets, so "5550108" finds
 * "+000 555 0108". An empty query matches everything.
 */
export function matchesSearch(
  query: string,
  texts: ReadonlyArray<string | undefined>,
  phones: readonly string[] = [],
): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;

  const text = texts.filter(Boolean).join(" ").toLowerCase();
  const phoneDigits = phones.map(digitsOnly);

  return words.every((word) => {
    if (text.includes(word)) return true;
    const wordDigits = digitsOnly(word);
    return wordDigits.length > 0 && phoneDigits.some((digits) => digits.includes(wordDigits));
  });
}
