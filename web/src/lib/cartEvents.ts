export const CART_ADDED_EVENT = 'pourl:cart-added'
export const OPEN_SEARCH_EVENT = 'pourl:open-search'

export function emitCartAdded(detail: { titre: string }) {
  window.dispatchEvent(new CustomEvent(CART_ADDED_EVENT, { detail }))
}

export function openSearchPalette() {
  window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT))
}