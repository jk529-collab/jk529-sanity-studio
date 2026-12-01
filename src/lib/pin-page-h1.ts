/** Keep the page H1 text block as the first canvas child. */
export function pinPageH1<T extends {_type?: string; textStructure?: unknown}>(
  blocks: T[],
  readStructure: (block: T) => string = (block) => String(block.textStructure ?? ''),
): T[] {
  const index = blocks.findIndex((block) => block._type === 'textBlock' && readStructure(block) === 'h1')
  if (index <= 0) return blocks
  const next = blocks.slice()
  const [heading] = next.splice(index, 1)
  if (!heading) return blocks
  next.unshift(heading)
  return next
}
