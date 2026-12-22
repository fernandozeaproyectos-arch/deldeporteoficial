/** Pieces of the page frame that other components need to reach. */
const CHAT_EVENT = "dd:open-chat";

export function openChat() {
  window.dispatchEvent(new Event(CHAT_EVENT));
}

export function onOpenChat(listener: () => void) {
  window.addEventListener(CHAT_EVENT, listener);
  return () => window.removeEventListener(CHAT_EVENT, listener);
}

/** The part of the header that stays on screen: the slim bar on small screens, the whole header on wide ones. */
export function stickyHeader(): HTMLElement | null {
  const header = document.querySelector<HTMLElement>(".site-header");
  if (!header) return document.querySelector("header");
  return window.innerWidth < 1100 ? header.querySelector<HTMLElement>("[data-site-bar]") : header;
}
