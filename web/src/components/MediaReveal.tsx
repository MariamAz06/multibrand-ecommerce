import { type CSSProperties, type ReactNode } from "react";
import { useInViewOnce } from "../hooks/useInViewOnce";

type Props = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

/** Masque image wipe — CSS transition + IntersectionObserver. */
export function MediaReveal({ children, className = "", delay = 0 }: Props) {
  const { ref, inView } = useInViewOnce<HTMLDivElement>({
    rootMargin: "-6% 0px",
  });
  const style =
    delay > 0
      ? ({ "--media-reveal-delay": `${delay}s` } as CSSProperties)
      : undefined;

  return (
    <div
      ref={ref}
      className={`media-reveal media-reveal-io${inView ? " is-visible" : ""} ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  );
}
