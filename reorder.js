// Tap and hold an item, then drag it to a new place among its siblings, like icons on a phone home screen.
// Holding still for menuMs, or a right-click or menu key, calls onHold for that item instead.
const holdMs = 400;
const menuMs = 2000;
const slop = 10; // pixels a finger may drift before the hold counts as a scroll

export function setupReorder(container, itemSelector, onDrop, onHold) {
  let press = null;
  let suppressClick = false;

  container.addEventListener("pointerdown", (event) => {
    const item = event.target.closest(itemSelector);
    suppressClick = false;
    if (!item || !event.isPrimary || event.button !== 0) return;
    press = { item, x: event.clientX, y: event.clientY, dragging: false, pointerId: event.pointerId };
    press.timer = setTimeout(startDrag, holdMs);
    press.menuTimer = setTimeout(openMenu, menuMs);
  });

  function startDrag() {
    const rect = press.item.getBoundingClientRect();
    press.dragging = true;
    press.grabX = press.x - rect.left;
    press.grabY = press.y - rect.top;
    press.item.setPointerCapture(press.pointerId);
    press.item.classList.add("dragging");
    container.classList.add("arranging");
    navigator.vibrate?.(20);
  }

  container.addEventListener("pointermove", (event) => {
    if (!press || event.pointerId !== press.pointerId) return;
    if (!press.dragging) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > slop) cancel();
      return;
    }
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > slop) press.moved = true;
    // shortcut: scrolls only while the finger moves near an edge; add a timed scroll if long lists need it.
    if (event.clientY < 80) scrollBy(0, -12);
    else if (event.clientY > innerHeight - 80) scrollBy(0, 12);

    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(itemSelector);
    if (target && target !== press.item && container.contains(target)) {
      const items = [...container.querySelectorAll(itemSelector)];
      const after = items.indexOf(target) > items.indexOf(press.item);
      target[after ? "after" : "before"](press.item);
    }
    follow(event);
  });

  // The dragged item keeps its place in the layout and is shifted under the finger.
  function follow(event) {
    press.item.style.transform = "none";
    const rect = press.item.getBoundingClientRect();
    press.item.style.transform = `translate(${event.clientX - press.grabX - rect.left}px, ${event.clientY - press.grabY - rect.top}px)`;
  }

  // Once the hold has started, the page must not scroll under the finger.
  container.addEventListener("touchmove", (event) => {
    if (press?.dragging) event.preventDefault();
  }, { passive: false });

  container.addEventListener("pointerup", finish);
  container.addEventListener("pointercancel", finish);

  // Still in place after the full hold: the finger wants the menu, not a move.
  function openMenu() {
    if (!press?.dragging || press.moved) return;
    const item = press.item;
    endDrag();
    cancel();
    onHold(item);
  }

  function finish(event) {
    if (!press || event.pointerId !== press.pointerId) return;
    if (press.dragging) {
      endDrag();
      if (press.moved) onDrop([...container.querySelectorAll(itemSelector)]);
    }
    cancel();
  }

  function endDrag() {
    press.item.classList.remove("dragging");
    press.item.style.transform = "";
    container.classList.remove("arranging");
    suppressClick = true;
  }

  function cancel() {
    clearTimeout(press?.timer);
    clearTimeout(press?.menuTimer);
    press = null;
  }

  // A hold must not open the item when the finger lifts, nor show the browser's link menu.
  container.addEventListener("click", (event) => {
    if (!suppressClick) return;
    suppressClick = false;
    event.preventDefault();
  }, true);
  // During a touch hold the phone also sends contextmenu; only a mouse or keyboard one opens the menu.
  container.addEventListener("contextmenu", (event) => {
    const item = event.target.closest(itemSelector);
    if (!item) return;
    event.preventDefault();
    if (!press) onHold(item);
  });
}
