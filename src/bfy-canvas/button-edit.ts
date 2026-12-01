/** Click-to-edit targets for design-button items and native buttons. */

export type LabeledItem = {
  _key?: string
  label?: string
  title?: string
  url?: string
  href?: string
}

const BRICK_CLICK_SELECTOR = [
  '[data-canvas-editable]',
  '.bfy-brick-hit',
  '.bfy-brick-btn',
  '.bfy-brick-text',
  '.bfy-brick-image',
  '.design-button-chip',
  '.design-button-chip-row',
  '.design-button-group',
  '.bfy-col-add',
  '.array-remove-btn',
  '.array-field-bar',
].join(', ')

export function designButtonTarget(itemKey: string) {
  return `item:${itemKey}:label`
}

export function readDesignButtonKey(target: string | undefined | null): string | null {
  const match = /^item:([^:]+):label$/.exec(target || '')
  return match?.[1] || null
}

export function canvasButtonTarget(itemKey: string) {
  return `button:${itemKey}:label`
}

export function readCanvasButtonKey(target: string | undefined | null): string | null {
  const match = /^button:([^:]+):label$/.exec(target || '')
  return match?.[1] || null
}

/** Button living inside a column brick. Target is `nested:<brick>:item:<id>:label` or `nested:<brick>:button:<id>:label`. */
export function readNestedButtonRef(
  target: string | undefined | null,
): {nestedKey: string; kind: 'design' | 'canvas'; itemKey: string} | null {
  const design = /^nested:([^:]+):item:([^:]+):label$/.exec(target || '')
  if (design) return {nestedKey: design[1], kind: 'design', itemKey: design[2]}
  const canvas = /^nested:([^:]+):button:([^:]+):label$/.exec(target || '')
  if (canvas) return {nestedKey: canvas[1], kind: 'canvas', itemKey: canvas[2]}
  return null
}

export function patchLabeledItems<T extends {_key?: string}>(items: T[], key: string, patch: Partial<T>): T[] {
  return items.map((item) => (String(item._key || '') === key ? {...item, ...patch} : item))
}

/** True when the click already belongs to a brick, button label, or column add control. */
export function clickBelongsToBrick(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== 'function') return false
  return Boolean((target as Element).closest(BRICK_CLICK_SELECTOR))
}
