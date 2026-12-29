export function shouldDropdownOpenAbove(anchor: HTMLElement | null, expectedHeight: number): boolean {
  if (!anchor) return false;

  const anchorRect = anchor.getBoundingClientRect();
  let boundaryTop = 0;
  let boundaryBottom = window.innerHeight;
  let parent = anchor.parentElement;

  while (parent && parent !== document.body) {
    const overflowY = window.getComputedStyle(parent).overflowY;
    if (overflowY === "auto" || overflowY === "scroll" || overflowY === "hidden") {
      const parentRect = parent.getBoundingClientRect();
      boundaryTop = parentRect.top;
      boundaryBottom = parentRect.bottom;
      break;
    }
    parent = parent.parentElement;
  }

  const roomAbove = anchorRect.top - boundaryTop;
  const roomBelow = boundaryBottom - anchorRect.bottom;
  return roomBelow < expectedHeight && roomAbove > roomBelow;
}
