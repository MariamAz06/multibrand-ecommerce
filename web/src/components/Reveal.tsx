import { createElement, type CSSProperties, type ReactNode } from "react";
import { useInViewOnce } from "../hooks/useInViewOnce";

type Props = {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "article" | "p" | "header" | "ul" | "aside" | "ol";
  /** clip-up | fade-up | scale */
  variant?: "clip" | "fade" | "scale";
};

/** Reveal éditorial — CSS + IntersectionObserver (no motion lib). */
export function Reveal({
  children,
  className = "",
  delay = 0,
  as = "div",
  variant = "fade",
}: Props) {
  const { ref, inView } = useInViewOnce<HTMLElement>({ rootMargin: "-8% 0px" });
  const style =
    delay > 0
      ? ({ "--reveal-delay": `${delay}s` } as CSSProperties)
      : undefined;

  return createElement(
    as,
    {
      ref,
      className: `reveal-io reveal-motion reveal-motion--${variant}${inView ? " is-visible" : ""}${className ? ` ${className}` : ""}`,
      style,
    },
    children,
  );
}
