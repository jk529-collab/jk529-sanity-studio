/** Studio is already behind Sanity login; any signed-in editor may use HTML tools. */
export function canUseHtmlTools(user: {roles?: readonly {name?: string}[]} | null | undefined): boolean {
  return Boolean(user)
}
