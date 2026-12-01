export type TextStructure =
  | 'paragraph'
  | 'blockquote'
  | 'quote'
  | 'importantQuote'
  | 'list'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'

export function textTag(structure: string): 'div' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'blockquote' {
  // H1 只屬於頁面標題；舊資料若仍是 h1，畫布／前台一律降成 h2
  if (structure === 'h1') return 'h2'
  if (structure === 'h2' || structure === 'h3' || structure === 'h4' || structure === 'h5' || structure === 'h6') {
    return structure
  }
  if (structure === 'quote' || structure === 'blockquote' || structure === 'importantQuote') return 'blockquote'
  if (structure === 'paragraph') return 'p'
  return 'div'
}

/** 選單不含 H1：全站唯一 H1＝右欄「頁面標題」。舊值 h1 仍可顯示（見 TextStructureBar），但不可新選。 */
export const TEXT_STRUCTURE_OPTIONS: Array<{value: TextStructure; label: string}> = [
  {value: 'paragraph', label: '段落'},
  {value: 'h2', label: 'H2'},
  {value: 'h3', label: 'H3'},
  {value: 'h4', label: 'H4'},
  {value: 'h5', label: 'H5'},
  {value: 'h6', label: 'H6'},
  {value: 'quote', label: '引文'},
  {value: 'importantQuote', label: '重要引文'},
  {value: 'list', label: '清單'},
]
