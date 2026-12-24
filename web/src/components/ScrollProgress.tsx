import { useEffect, useRef } from "react";

const SCROLL_TIMELINE =
  typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: scroll()");

/**
 * Barre de progression de scroll (fenêtre native).
 * CSS scroll-driven animation quand c'est supporté ; sinon une mise à jour par frame,
 * sans rendu React, via la variable --scroll-progress (transform: scaleX).
 */
export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (SCROLL_TIMELINE || !bar) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      bar.style.setProperty(
        "--scroll-progress",
        String(max > 0 ? doc.scrollTop / max : 0),
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div className="scroll-progress" aria-hidden="true">
      <div ref={barRef} className="scroll-progress-bar" />
    </div>
  );
}
