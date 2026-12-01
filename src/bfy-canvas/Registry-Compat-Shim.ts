import {
  BUYFORYOUS_BLOCK_REGISTRY as OLD_REGISTRY,
  BUYFORYOUS_DEDICATED_TYPES as OLD_DEDICATED,
  SELF_PADDED_TYPES as OLD_SELF_PADDED,
  BUYFORYOUS_PALETTE as OLD_PALETTE,
} from './buyforyousBlockRegistry'

import {
  BUYFORYOUS_BLOCK_REGISTRY as NEW_REGISTRY,
  BUYFORYOUS_DEDICATED_TYPES as NEW_DEDICATED,
  SELF_PADDED_TYPES as NEW_SELF_PADDED,
  BUYFORYOUS_PALETTE as NEW_PALETTE,
} from './buyforyousBlockRegistry.fixed'

// 合併新舊，舊的 lifeProposals + 新的 lifeProposal 自動相容
export const BUYFORYOUS_BLOCK_REGISTRY = {...OLD_REGISTRY, ...NEW_REGISTRY}

export const BUYFORYOUS_DEDICATED_TYPES = new Set([...OLD_DEDICATED, ...NEW_DEDICATED])

export const SELF_PADDED_TYPES = new Set([...OLD_SELF_PADDED, ...NEW_SELF_PADDED])

// Palette 去重合併
export const BUYFORYOUS_PALETTE = [
  ...OLD_PALETTE,
  ...NEW_PALETTE.filter((p) => !OLD_PALETTE.some((o) => (o as any).type === (p as any).type)),
] as const

export function isBuyforyousDedicatedType(type: string) {
  return BUYFORYOUS_DEDICATED_TYPES.has(type)
}

export function isSelfPaddedType(type: string) {
  return SELF_PADDED_TYPES.has(type)
}
