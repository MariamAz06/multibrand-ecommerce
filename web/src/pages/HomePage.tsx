import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { DropRail } from "../components/DropRail";
import { Seo } from "../components/Seo";
import { Icon } from "../components/Icon";
import { Magnetic } from "../components/Magnetic";
import { Marquee } from "../components/Marquee";
import { MediaReveal } from "../components/MediaReveal";
import { Picture } from "../components/Picture";
import { Reveal } from "../components/Reveal";
import { SmartImage } from "../components/SmartImage";
import { useLocalePath } from "../hooks/useLocalePath";
import { usePointerParallax } from "../hooks/usePointerParallax";
import { GENRES, type Genre } from "../types";

const HERO_IMAGE = "/media/hero-ss27.jpg";

const panelImages: Record<Genre, string> = {
  femme:
    "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=80",
  homme:
    "https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=80",
  enfant:
    "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=80",
};

export default function HomePage() {
  const { t } = useTranslation();
  const lp = useLocalePath();
  const mediaRef = usePointerParallax<HTMLImageElement>(16);

  return (
    <>
      <Seo title={t("home.heroTitle")} description={t("home.tagline")} />
      <section className="hero-home">
        <div className="hero-home-frame">
          <Picture
            ref={mediaRef}
            src={HERO_IMAGE}
            widths={[900]}
            alt=""
            width={900}
            height={600}
            priority
            className="hero-home-media hero-home-media--ken"
            style={{ objectPosition: "center 28%" }}
          />
        </div>
        <div className="hero-home-shade" aria-hidden="true" />
        <div className="hero-home-grain" aria-hidden="true" />
        <div className="hero-home-veil" aria-hidden="true" />

        <div className="hero-home-inner">
          <div className="hero-home-copy">
            <Picture
              className="hero-logo hero-logo--pl animate-rise"
              src="/brand/logo-pl-light.png"
              widths={[320, 640]}
              sizes="(min-width: 640px) 20rem, 72vw"
              alt={t("brand")}
              width={1254}
              height={1254}
              priority
            />
            <h1 className="hero-title animate-rise-delay">
              {t("home.heroTitle")}
            </h1>
            <p className="hero-tagline animate-rise-delay">
              {t("home.tagline")}
            </p>
            <div className="cta-row animate-rise-delay-2">
              <Magnetic strength={0.32}>
                <Link
                  to={lp("/femme/vetements")}
                  className="btn-primary btn-icon btn-liquid"
                >
                  {t("home.heroDiscover")}
                  <Icon name="arrowRight" size={16} className="btn-arrow" />
                </Link>
              </Magnetic>
              <Magnetic strength={0.28}>
                <Link
                  to={lp("/homme/vetements")}
                  className="btn-ghost btn-icon"
                >
                  {t("home.ctaMen")}
                  <Icon name="arrowRight" size={16} className="btn-arrow" />
                </Link>
              </Magnetic>
            </div>
          </div>

          <a href="#drop" className="hero-scroll" aria-label={t("home.scroll")}>
            <span />
            {t("home.scroll")}
          </a>
        </div>
      </section>

      <Marquee />

      <DropRail />

      <section className="univers-section">
        <Reveal className="univers-head" variant="fade">
          <p className="eyebrow">{t("home.univers")}</p>
          <h2 className="type-display univers-title">{t("home.swipe")}</h2>
        </Reveal>

        <div className="univers-stack">
          {GENRES.map((genre, index) => (
            <GenreBand key={genre} genre={genre} index={index} />
          ))}
        </div>
      </section>
    </>
  );
}

function GenreBand({ genre, index }: { genre: Genre; index: number }) {
  const { t } = useTranslation();
  const lp = useLocalePath();
  const types = ["vetements", "chaussures", "accessoires"] as const;

  return (
    <article
      className={`univers-band scroll-lift is-style-${index}${index % 2 === 1 ? " is-flip" : ""}`}
    >
      <Link
        to={lp(`/${genre}/vetements`)}
        className="univers-band-media"
        aria-label={t(`genres.${genre}`)}
        viewTransition
      >
        <MediaReveal delay={index * 0.08}>
          <SmartImage
            src={panelImages[genre]}
            alt=""
            aspectRatio="3 / 4"
            maxWidth={640}
            sizes="(max-width: 959px) 92vw, 380px"
            className="univers-band-smart"
          />
        </MediaReveal>
      </Link>
      <Reveal className="univers-band-body" variant="fade" delay={0.1}>
        <h3 className="univers-band-title">{t(`genres.${genre}`)}</h3>
        <p className="univers-band-copy">{t(`home.genreCopy.${genre}`)}</p>
        <ul className="univers-band-links" aria-label={t(`genres.${genre}`)}>
          {types.map((type) => (
            <li key={type}>
              <Link to={lp(`/${genre}/${type}`)}>{t(`types.${type}`)}</Link>
            </li>
          ))}
        </ul>
        <Link
          to={lp(`/${genre}/vetements`)}
          className="btn-outline btn-sm univers-band-explore btn-icon"
        >
          {t("home.explore")}
          <Icon name="arrowRight" size={14} className="btn-arrow" />
        </Link>
      </Reveal>
    </article>
  );
}
