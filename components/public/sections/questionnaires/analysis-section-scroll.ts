const desktopQuery = "(min-width: 48rem)";
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function readStickyTop(element: HTMLElement) {
  const top = Number.parseFloat(window.getComputedStyle(element).top);
  return Number.isFinite(top) ? top : 0;
}

function readStickyOffset(nav: HTMLElement) {
  const stickyTop = readStickyTop(nav);
  return window.matchMedia(desktopQuery).matches ? stickyTop : stickyTop + nav.offsetHeight;
}

export function scrollPanelIntoView(panel: HTMLElement, nav: HTMLElement) {
  const offset = readStickyOffset(nav);
  const panelTop = panel.getBoundingClientRect().top;
  if (panelTop >= offset) return;
  window.scrollTo({
    top: window.scrollY + panelTop - offset,
    behavior: window.matchMedia(reducedMotionQuery).matches ? "auto" : "smooth",
  });
}

export function revealActiveNavItem(list: HTMLElement) {
  if (window.matchMedia(desktopQuery).matches) return;
  const active = list.querySelector<HTMLElement>('[aria-current="true"]');
  const item = active?.parentElement;
  if (!item) return;
  const start = item.offsetLeft;
  const end = start + item.offsetWidth;
  if (start >= list.scrollLeft && end <= list.scrollLeft + list.clientWidth) return;
  list.scrollTo({ left: Math.max(0, start - 16), behavior: "auto" });
}
