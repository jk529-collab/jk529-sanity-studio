/** Data skeleton for interactiveSpecBlock. Visible copy is filled in the page editor. */

export const INTERACTIVE_SPEC_SKELETON = [
  {packId: '7', label: '7-day', price: 900},
  {packId: '15', label: '15-day', price: 1700},
  {packId: '30', label: '30-day', price: 2980},
] as const

export function interactiveSpecOption(createKey: () => string, row: (typeof INTERACTIVE_SPEC_SKELETON)[number]) {
  return {
    _key: createKey(),
    _type: 'specOption',
    label: row.label,
    price: row.price,
    desc: '',
    leftTitle: row.label,
    leftIntroList: [row.label],
    bottomParagraph: '',
    urlShopcar: '',
    urlPayment: '',
  }
}

export function interactiveSpecFields(createKey: () => string) {
  return {
    specs: INTERACTIVE_SPEC_SKELETON.map((row) => interactiveSpecOption(createKey, row)),
  }
}
