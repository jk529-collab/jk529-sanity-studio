import {previewSiteBaseUrl, PRODUCTION_PREVIEW_ORIGIN, previewOriginForChannel} from '../lib/preview-paths'

/** JK529 Studio：bfy-canvas editor（自 Life 複製）。預覽指向 JK529 前台，不連 buyforyous。 */
export const PREVIEW_ORIGIN = PRODUCTION_PREVIEW_ORIGIN

export function previewOriginForSite(site?: string | null): string {
  return previewOriginForChannel(site)
}

export {previewSiteBaseUrl}

export const CANVAS_PREVIEW_SECRET_ID = 'jk529-canvas-preview'
