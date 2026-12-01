export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_HINT = '僅小寫英文、數字與連字號（-），不可含斜線 /';

export function slugifyStrict(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function isPageSlugUniqueBySite(
  slug: string,
  context: {
    document?: {_id?: string; site?: string} | undefined;
    getClient: (options: {apiVersion: string}) => {fetch: (query: string, params: Record<string, unknown>) => Promise<number>};
  },
): Promise<boolean> {
  const site = context.document?.site === 'e2buy' ? 'e2buy' : 'buyforyous';
  const rawId = context.document?._id || '';
  const publishedId = rawId.replace(/^drafts\./, '');
  const client = context.getClient({apiVersion: '2026-08-10'});
  const count = await client.fetch(
    `count(*[_type == "page" && slug.current == $slug && !(_id in [$id, $draftId]) && (
      $site == "e2buy" && site == "e2buy" ||
      $site != "e2buy" && (site != "e2buy" || !defined(site))
    )])`,
    {slug, site, id: publishedId, draftId: `drafts.${publishedId}`},
  );
  return count === 0;
}

export function validateSlugValue(value: { current?: string } | string | undefined): true | string {
  const current = (typeof value === 'string' ? value : value?.current)?.trim() ?? '';
  if (!current) return '請填 slug';
  if (current.includes('/')) return '不可含斜線 /。品牌頁網址由前台 /brand/[slug] 組成，後台只填 orthomol';
  if (!SLUG_PATTERN.test(current)) return SLUG_HINT;
  return true;
}
