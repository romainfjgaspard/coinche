/**
 * The back "Au nom de la table" prints the named table's name (docs/DECOR.md). Pure: how
 * a table name (`[a-z0-9-]{2,30}`, as in its address) is laid out on the back of a card.
 */

/** Letters per line, so that a line still reads on the smallest backs (the phone's). */
const LINE = 10
const MAX_LINES = 3

/**
 * The name in capitals, its dashes turned into spaces, its words packed into short lines
 * (a longer word keeps a line of its own, squeezed to fit when drawn); at most three
 * lines, the rest joining the last one. Null without a name: the back then falls back
 * to the one matching the ambiance.
 */
export function tableNameLines(name: string | null): string[] | null {
  const words = (name ?? '').toUpperCase().split('-').filter(Boolean)
  if (words.length === 0) return null
  const lines: string[] = []
  for (const word of words) {
    const last = lines.at(-1)
    if (last !== undefined && last.length + 1 + word.length <= LINE)
      lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines.length > MAX_LINES
    ? [...lines.slice(0, MAX_LINES - 1), lines.slice(MAX_LINES - 1).join(' ')]
    : lines
}
