import { useMemo, type CSSProperties } from "react";

interface Props {
  text: string;
  className?: string;
}

/** Marque hero — cascade de lettres en CSS, repli reduced-motion. */
export function KineticBrand({ text, className = "" }: Props) {
  const chars = useMemo(() => Array.from(text), [text]);

  return (
    <h1
      className={`kinetic-brand kinetic-brand--split ${className}`.trim()}
      aria-label={text}
    >
      {chars.map((char, i) => (
        <span
          key={`${char}-${i}`}
          className={`kinetic-brand-char${char === "L" || char === "ل" ? " kinetic-brand-mark" : ""}`}
          aria-hidden="true"
          style={
            {
              animationDelay: `${0.08 + i * 0.045}s`,
            } as CSSProperties
          }
        >
          {char === " " ? "\u00A0" : char}
        </span>
      ))}
    </h1>
  );
}
