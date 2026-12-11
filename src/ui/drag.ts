// Follows one press until release by listening on the window. Pointer capture is not used: inside
// Wallpaper Engine it drops the moves of a held button, so sliders could be clicked but not dragged.
// Mouse events are listened to as well, for hosts that deliver only those while a button is held.

export interface DragHandlers {
  move(x: number, y: number): void;
  up(x: number, y: number): void;
  cancel?(): void;
}

export function trackDrag(h: DragHandlers): () => void {
  let done = false;
  const onMove = (e: PointerEvent | MouseEvent) => !done && h.move(e.clientX, e.clientY);
  const onUp = (e: PointerEvent | MouseEvent) => {
    if (done) return;
    stop();
    h.up(e.clientX, e.clientY);
  };
  const onCancel = () => {
    if (done) return;
    stop();
    h.cancel?.();
  };
  const stop = () => {
    done = true;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("mouseup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("blur", onCancel);
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("mousemove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("mouseup", onUp);
  window.addEventListener("pointercancel", onCancel);
  window.addEventListener("blur", onCancel);
  return onCancel;
}
