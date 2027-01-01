import { useLayoutEffect } from "react";

function wheelContainer(event: WheelEvent) {
  for (const element of event.composedPath()) {
    if (!(element instanceof HTMLElement)) continue;
    if (element === document.body) break;
    if (element.matches("select, input[type=number]")) return;

    const { overflowY, overscrollBehaviorY } = getComputedStyle(element);
    if (/^(auto|scroll)$/.test(overflowY)) {
      const max = element.scrollHeight - element.clientHeight;
      const canScroll =
        event.deltaY > 0 ? element.scrollTop < max - 1 : element.scrollTop > 0;
      if (max > 0 && canScroll) return element;
      if (overscrollBehaviorY !== "auto") return;
    }
    if (element.matches("dialog[open]")) return;
  }

  if (!document.querySelector("dialog[open]")) return document.scrollingElement;
}

export function useSmoothScroll(locationKey: string) {
  useLayoutEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let active: Element | null | undefined;
    let destination = 0;
    let position = 0;
    let written = 0;
    let previousTime = 0;

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      active = null;
    }

    function animate(time: number) {
      if (
        !active?.isConnected ||
        active.scrollTop !== written ||
        (active === document.scrollingElement &&
          document.querySelector("dialog[open]"))
      ) {
        stop();
        return;
      }

      destination = Math.min(
        destination,
        active.scrollHeight - active.clientHeight,
      );
      // Keep fractional progress even when the browser rounds scrollTop.
      const elapsed = Math.max(0, time - previousTime);
      position += (destination - position) * (1 - Math.exp(-elapsed / 55));
      previousTime = time;
      const finished = Math.abs(destination - position) < 1;
      active.scrollTo({
        top: finished ? destination : position,
        behavior: "instant",
      });
      written = active.scrollTop;
      if (finished) stop();
      else frame = requestAnimationFrame(animate);
    }

    function wheel(event: WheelEvent) {
      const mode = event.deltaMode;
      if (
        motion.matches ||
        event.defaultPrevented ||
        !event.cancelable ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.deltaX ||
        !event.deltaY
      ) {
        stop();
        return;
      }

      const container = wheelContainer(event);
      if (!container) {
        stop();
        return;
      }

      if (container !== active || container.scrollTop !== written) {
        stop();
        active = container;
        destination = position = written = container.scrollTop;
        previousTime = performance.now();
      }

      const unit =
        mode === WheelEvent.DOM_DELTA_LINE
          ? parseFloat(getComputedStyle(container).lineHeight) || 16
          : mode === WheelEvent.DOM_DELTA_PAGE
            ? container.clientHeight
            : 1;
      const delta = event.deltaY * unit;
      if (Math.sign(delta) !== Math.sign(destination - position))
        destination = position;
      destination = Math.max(
        0,
        Math.min(
          destination + delta,
          container.scrollHeight - container.clientHeight,
        ),
      );
      event.preventDefault();
      if (!frame) frame = requestAnimationFrame(animate);
    }

    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("pointerdown", stop, { passive: true });
    window.addEventListener("keydown", stop);
    window.addEventListener("focusin", stop);
    motion.addEventListener("change", stop);
    return () => {
      stop();
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("focusin", stop);
      motion.removeEventListener("change", stop);
    };
  }, [locationKey]);
}
