// URL fragments must be ASCII. Latin headings keep their words (accents are
// folded); headings with no ASCII letters/numbers get a stable hash.
export function asciiSlug(input: string): string {
  const folded = input
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
  if (/[a-z0-9]/.test(folded)) return folded || 'section'
  let hash = 5381
  for (const char of input) hash = ((hash * 33) ^ (char.codePointAt(0) || 0)) >>> 0
  return `section-${hash.toString(36)}`
}
