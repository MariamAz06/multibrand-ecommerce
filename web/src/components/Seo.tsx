import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { SUPPORTED_LANGS } from "../i18n";
import { localePath, parseLocalePath } from "../i18n/routing";
import { BRAND } from "../lib/brand";
import { absoluteUrl } from "../lib/seo";

const SITE_NAME = BRAND.name;
const DEFAULT_TITLE = `${SITE_NAME} — ${BRAND.season}`;

function upsertMeta(
  key: string,
  content: string,
  attr: "name" | "property" = "name",
) {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`,
  );
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

function upsertLink(rel: string, href: string, extra?: Record<string, string>) {
  const selector = extra?.hreflang
    ? `link[rel="${rel}"][hreflang="${extra.hreflang}"]`
    : `link[rel="${rel}"]`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement("link");
    el.rel = rel;
    if (extra?.hreflang) el.hreflang = extra.hreflang;
    document.head.appendChild(el);
  }
  el.href = href;
}

export type SeoProps = {
  title?: string;
  description?: string;
  image?: string | null;
  type?: "website" | "product";
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  children?: ReactNode;
};

export function Seo({
  title,
  description: descriptionProp,
  image,
  type = "website",
  noIndex,
  jsonLd,
  children,
}: SeoProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { lang, rest } = parseLocalePath(pathname);
  const description = descriptionProp ?? t("seo.defaultDescription");
  const ogLocale = `${lang}_TN`;
  const pageTitle = title ? `${title} — ${SITE_NAME}` : DEFAULT_TITLE;
  const canonicalPath = pathname || "/fr";
  const ogImage = image ? absoluteUrl(image) : absoluteUrl("/brand/logo.png");

  useEffect(() => {
    document.title = pageTitle;
    upsertMeta("description", description);
    upsertMeta("robots", noIndex ? "noindex,nofollow" : "index,follow");

    upsertMeta("og:site_name", SITE_NAME, "property");
    upsertMeta("og:title", pageTitle, "property");
    upsertMeta("og:description", description, "property");
    upsertMeta("og:type", type, "property");
    upsertMeta("og:url", absoluteUrl(canonicalPath), "property");
    upsertMeta("og:image", ogImage, "property");
    upsertMeta("og:locale", ogLocale, "property");

    upsertMeta("twitter:card", "summary_large_image");
    upsertMeta("twitter:title", pageTitle);
    upsertMeta("twitter:description", description);
    upsertMeta("twitter:image", ogImage);

    upsertLink("canonical", absoluteUrl(canonicalPath));

    for (const lang of SUPPORTED_LANGS) {
      upsertLink("alternate", absoluteUrl(localePath(lang, rest)), {
        hreflang: lang,
      });
    }
    upsertLink("alternate", absoluteUrl(localePath("fr", rest)), {
      hreflang: "x-default",
    });

    const scriptId = "seo-json-ld";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    const payloads = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];

    if (payloads.length === 0) {
      script?.remove();
      return;
    }

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(
      payloads.length === 1 ? payloads[0] : payloads,
    );
  }, [
    pageTitle,
    description,
    type,
    noIndex,
    canonicalPath,
    ogImage,
    ogLocale,
    jsonLd,
    rest,
  ]);

  return children ?? null;
}
