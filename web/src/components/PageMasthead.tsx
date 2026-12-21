import type { ReactNode } from "react";

type PageMastheadProps = {
  eyebrow?: string;
  title: string;
  lead?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  dark?: boolean;
  stamp?: string;
};

export function PageMasthead({
  eyebrow,
  title,
  lead,
  meta,
  actions,
  dark = false,
  stamp,
}: PageMastheadProps) {
  return (
    <header
      className={`page-masthead page-masthead--enter${dark ? " page-masthead--dark" : ""}`}
    >
      <span className="page-masthead-frame" aria-hidden="true" />
      {stamp ? (
        <span className="page-stamp page-stamp--enter" aria-hidden="true">
          {stamp}
        </span>
      ) : null}
      <div className="page-masthead-copy">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <div className="page-masthead-title-wrap">
          <span className="page-masthead-ghost" aria-hidden="true">
            {title}
          </span>
          <h1 className="type-display page-masthead-title">{title}</h1>
        </div>
        {lead ? <p className="page-masthead-lead">{lead}</p> : null}
        {meta ? <div className="page-masthead-meta">{meta}</div> : null}
      </div>
      {actions ? <div className="page-masthead-actions">{actions}</div> : null}
    </header>
  );
}
