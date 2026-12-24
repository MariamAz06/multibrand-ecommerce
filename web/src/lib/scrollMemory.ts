/**
 * Mémoire par entrée d'historique (clé `location.key` de React Router) :
 * position de défilement et nombre de pages chargées dans les listes infinies.
 * Conservée en sessionStorage pour survivre à un rechargement de l'onglet.
 */

const STORAGE_KEY = "pourl_scroll_memory";
const MAX_ENTRIES = 40;

export interface EntryMemory {
  /** URL de l'entrée : une nouvelle URL tapée à la main réutilise la clé `default` */
  path?: string;
  y?: number;
  pages?: number;
}

let memory: Map<string, EntryMemory> | null = null;

function load(): Map<string, EntryMemory> {
  if (memory) return memory;
  memory = new Map();
  try {
    const parsed = JSON.parse(
      sessionStorage.getItem(STORAGE_KEY) ?? "[]",
    ) as unknown;
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (
          Array.isArray(item) &&
          typeof item[0] === "string" &&
          item[1] &&
          typeof item[1] === "object"
        ) {
          memory.set(item[0], item[1] as EntryMemory);
        }
      }
    }
  } catch {
    /* mémoire illisible : on repart de zéro */
  }
  return memory;
}

export function persistScrollMemory() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...load()]));
  } catch {
    /* quota dépassé : la mémoire reste valable pour la session en cours */
  }
}

export function rememberEntry(
  key: string,
  patch: EntryMemory,
  { persist = true } = {},
) {
  const map = load();
  const next = { ...map.get(key), ...patch };
  // Réinsérer place l'entrée en fin de Map : les plus anciennes sont évincées en premier
  map.delete(key);
  map.set(key, next);
  while (map.size > MAX_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
  if (persist) persistScrollMemory();
}

export function recallEntry(key: string): EntryMemory | undefined {
  return load().get(key);
}

export function resetScrollMemoryForTests() {
  memory = null;
}
