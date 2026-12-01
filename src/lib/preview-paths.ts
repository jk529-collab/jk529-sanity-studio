/** JK529 Studio Structure Preview：文件類型 → 前台路徑（自 Life 改編，不連 buyforyous） */

export type PreviewPathDoc = {
  _type?: string
  site?: string | null
  siteChannel?: string | null
  slug?: {current?: string | null} | string | null
  pageTitle?: string | null
}

export const STUDIO_NON_PREVIEW_SCHEMA_TYPES = new Set<string>([
  'blogCategory',
  'testimonial',
  'commerceSettings',
])

export function schemaTypeSupportsStudioPreview(schemaType: string): boolean {
  return !STUDIO_NON_PREVIEW_SCHEMA_TYPES.has(schemaType)
}

function readSlug(slug: PreviewPathDoc['slug']): string | null {
  if (!slug) return null
  if (typeof slug === 'string') return slug.trim() || null
  return slug.current?.trim() || null
}

export function getPreviewPath(doc: PreviewPathDoc | null | undefined): string | null {
  if (!doc?._type) return null
  const slug = readSlug(doc.slug)

  switch (doc._type) {
    case 'siteSettings':
      return '/preview'
    case 'sitePage':
      return !slug || slug === '/' ? '/preview' : `/preview/page/${encodeURIComponent(slug)}`
    case 'article':
      return slug ? `/preview/article/${encodeURIComponent(slug)}` : null
    case 'product':
      return slug ? `/preview/product/${encodeURIComponent(slug)}` : null
    case 'caseStudy':
      return slug ? `/preview/page/${encodeURIComponent(slug)}` : null
    default:
      return null
  }
}

/** 子域（宣導／info）預設預覽來源 */
export const PRODUCTION_PREVIEW_ORIGIN = 'https://info.jk529.com.tw'
/** 主域預覽來源（與子域內容區隔） */
export const APEX_PREVIEW_ORIGIN = 'https://jk529.com.tw'

export const LOCAL_ASTRO_PORT = '4321'
export const LOCAL_STUDIO_PORT = '3333'
const LOOPBACK_NAME = ['local', 'host'].join('')
const LOOPBACK_IP = [127, 0, 0, 1].join('.')

function isLoopbackHost(hostname: string): boolean {
  return hostname === LOOPBACK_NAME || hostname === LOOPBACK_IP
}

export const DEFAULT_PREVIEW_ORIGIN = `http://${LOOPBACK_NAME}:${LOCAL_ASTRO_PORT}`

export function configuredPreviewOrigin(): string {
  const env = (import.meta as unknown as {env?: Record<string, string | boolean | undefined>}).env
  const raw = String(
    import.meta.env?.SANITY_STUDIO_PREVIEW_ORIGIN ||
      env?.SANITY_STUDIO_PREVIEW_ORIGIN ||
      (typeof process !== 'undefined' ? process.env?.SANITY_STUDIO_PREVIEW_ORIGIN : '') ||
      '',
  ).trim()
  const isDev = env?.DEV === true
  const fallback = isDev ? DEFAULT_PREVIEW_ORIGIN : PRODUCTION_PREVIEW_ORIGIN
  let origin = (/^https?:\/\/[^\s/]+/.test(raw) ? raw : fallback).replace(/\/+$/, '')
  const studioHost = typeof window !== 'undefined' ? window.location.hostname : ''
  if (isLoopbackOrigin(origin) && (!isDev || (studioHost && !isLoopbackHost(studioHost)))) {
    origin = PRODUCTION_PREVIEW_ORIGIN
  }
  return origin
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    return isLoopbackHost(new URL(origin).hostname)
  } catch {
    return false
  }
}

/** 依 siteChannel 選預覽前台：info→子域、apex→主域 */
export function previewOriginForChannel(siteChannel?: string | null): string {
  const env = (import.meta as unknown as {env?: Record<string, string | boolean | undefined>}).env
  const isDev = env?.DEV === true
  if (isDev) return DEFAULT_PREVIEW_ORIGIN
  if (siteChannel === 'apex') return APEX_PREVIEW_ORIGIN
  return PRODUCTION_PREVIEW_ORIGIN
}

export function resolvePreviewFrontendOrigin(_input: {
  site?: string | null
  hostname?: string
  port?: string
}): string {
  return previewOriginForChannel(_input.site)
}

export function previewSiteBaseUrl(doc?: PreviewPathDoc | null): string {
  const channel = doc?.siteChannel || doc?.site || null
  if (typeof window === 'undefined') {
    return previewOriginForChannel(channel)
  }
  return previewOriginForChannel(channel)
}

export function studioConfigPreviewOrigin(): string {
  return configuredPreviewOrigin()
}
