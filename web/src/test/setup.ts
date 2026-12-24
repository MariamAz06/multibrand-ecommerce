import "@testing-library/jest-dom/vitest";
import i18n from "../i18n";

// jsdom n'implémente ni matchMedia ni IntersectionObserver (utilisés par Reveal)
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

if (typeof window.IntersectionObserver === "undefined") {
  class IntersectionObserverStub {
    readonly root = null;
    readonly rootMargin = "";
    readonly thresholds = [];
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  window.IntersectionObserver =
    IntersectionObserverStub as unknown as typeof IntersectionObserver;
}

// jsdom n'implémente pas le défilement de la fenêtre
window.scrollTo = (() => {}) as typeof window.scrollTo;

// en et ar sont chargés à la demande dans l'app : les tests les veulent disponibles d'emblée
await i18n.loadLanguages(["en", "ar"]);
await i18n.changeLanguage("fr");
