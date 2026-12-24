// The card look chosen in this browser.
const CARD_LOOK_KEY = 'refresherspace:card-look'
const listeners = new Set<() => void>()

export const readStoredCardLook = () => localStorage.getItem(CARD_LOOK_KEY)

export const writeStoredCardLook = (id: string) => {
  localStorage.setItem(CARD_LOOK_KEY, id)
  listeners.forEach((listener) => listener())
}

export const subscribeToCardLook = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
