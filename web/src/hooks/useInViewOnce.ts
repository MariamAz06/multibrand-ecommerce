import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../lib/motion";

type Options = {
  rootMargin?: string;
  threshold?: number;
};

/** IntersectionObserver gate — respects prefers-reduced-motion. */
export function useInViewOnce<T extends Element>(options: Options = {}) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(prefersReducedMotion);
  const { rootMargin = "-8% 0px", threshold } = options;

  useEffect(() => {
    if (inView) return;
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [inView, rootMargin, threshold]);

  return { ref, inView };
}
