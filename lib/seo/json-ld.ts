/**
 * Serialises structured data for an inline `<script type="application/ld+json">`.
 *
 * `JSON.stringify` alone is not safe inside HTML: a value containing
 * `</script>` closes the element early and lets the rest of the string run as
 * markup. Escaping the five characters below keeps the payload valid JSON while
 * making it impossible to terminate the script element. JSON parsers decode
 * the `\uXXXX` escapes back to the original characters, so search engines still
 * read the intended value.
 */

const ESCAPES: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

export const serializeJsonLd = (value: unknown): string =>
  (JSON.stringify(value) ?? 'null').replace(
    /[<>&\u2028\u2029]/g,
    (character) => ESCAPES[character] ?? character,
  );
