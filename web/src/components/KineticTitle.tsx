interface Props {
  text: string
  className?: string
  as?: 'h1' | 'h2' | 'p'
}

export function KineticTitle({ text, className = '', as: Tag = 'h1' }: Props) {
  const chars = Array.from(text)

  return (
    <Tag className={`kinetic-title ${className}`.trim()} aria-label={text}>
      {chars.map((char, i) => (
        <span
          key={`${char}-${i}`}
          className="kinetic-title-char"
          style={{ animationDelay: `${0.03 + i * 0.035}s` }}
          aria-hidden="true"
        >
          {char === ' ' ? '\u00A0' : char}
        </span>
      ))}
    </Tag>
  )
}
