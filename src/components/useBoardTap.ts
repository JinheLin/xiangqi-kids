import { useRef } from 'react';
import type { HTMLAttributes, PointerEvent } from 'react';

// Ignore drags, long presses and multi-touch while keeping keyboard clicks.
export function useBoardTap() {
  const touch = useRef<{ id: number; x: number; y: number; time: number; cancelled: boolean } | null>(null);
  const ignoreClick = useRef(false);
  function trackTouch(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse') { touch.current = null; ignoreClick.current = false; return; }
    if (!event.isPrimary) {
      if (touch.current) touch.current.cancelled = true;
      ignoreClick.current = true;
      return;
    }
    ignoreClick.current = false;
    touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, cancelled: false };
  }
  const handlers: HTMLAttributes<HTMLDivElement> = {
    onContextMenu: e => e.preventDefault(),
    onPointerDown: trackTouch,
    onPointerMove: e => {
      const gesture = touch.current;
      if (gesture && gesture.id === e.pointerId && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > 12) gesture.cancelled = true;
    },
    onPointerUp: e => {
      const gesture = touch.current;
      if (gesture && gesture.id === e.pointerId) {
        ignoreClick.current = gesture.cancelled || e.timeStamp - gesture.time > 650;
        touch.current = null;
      }
    },
    onPointerCancel: () => { touch.current = null; ignoreClick.current = true; },
  };
  return { handlers, accepts: (detail: number) => detail === 0 || !ignoreClick.current };
}
