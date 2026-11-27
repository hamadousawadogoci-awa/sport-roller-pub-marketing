// Niveau d'immersion de l'appareil (storyboard §2.3). Exécuté côté client uniquement.
//  - static : mouvement réduit demandé → aucun mouvement automatique
//  - lite   : connexion lente / économie de données / peu de mémoire ou de cœurs → pas de WebGL
//  - full   : expérience complète
// Le test WebGL (checkWebGL) est lancé à la demande par ThreeSlot, pendant un temps mort du navigateur,
// pour ne rien coûter au premier affichage ; s'il échoue, ou si les fps s'effondrent, downgradeToLite()
// fait passer tout le site en « lite » (mémorisé pour la session).
// Forçage pour les tests : ?immersion=full|lite|static (mémorisé pour la session).
export type DeviceTier = "static" | "lite" | "full";

const TIERS: readonly DeviceTier[] = ["static", "lite", "full"];
const STORAGE_KEY = "srpm-immersion";
const DOWNGRADE_KEY = "srpm-immersion-downgraded";

type NavigatorExtras = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

function isTier(value: string | null): value is DeviceTier {
  return value !== null && (TIERS as readonly string[]).includes(value);
}

function readForcedTier(): DeviceTier | null {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("immersion");
    if (isTier(fromUrl)) {
      sessionStorage.setItem(STORAGE_KEY, fromUrl);
      return fromUrl;
    }
    const stored = sessionStorage.getItem(STORAGE_KEY);
    return isTier(stored) ? stored : null;
  } catch {
    return null;
  }
}

// ----- Rétrogradation à l'exécution (WebGL absent ou trop lent) -----
let downgraded: boolean | null = null;
const listeners = new Set<() => void>();

function isDowngraded(): boolean {
  if (downgraded === null) {
    try {
      downgraded = sessionStorage.getItem(DOWNGRADE_KEY) === "1";
    } catch {
      downgraded = false;
    }
  }
  return downgraded;
}

/** Abonnement aux changements de niveau décidés à l'exécution (utilisé par ImmersionProvider). */
export function subscribeTier(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

/** True si le niveau a été forcé à « full » par ?immersion=full (mode test : on ne rétrograde pas). */
export function isTierForcedFull(): boolean {
  return typeof window !== "undefined" && readForcedTier() === "full";
}

/** Bascule en « lite » pour la session (3D trop lente ou indisponible). Sans effet si « full » est forcé pour un test. */
export function downgradeToLite(): void {
  if (typeof window === "undefined" || isTierForcedFull() || isDowngraded()) return;
  downgraded = true;
  try {
    sessionStorage.setItem(DOWNGRADE_KEY, "1");
  } catch {
    // stockage indisponible : la bascule vaut pour la page en cours
  }
  listeners.forEach((listener) => listener());
}

let webglOk: boolean | null = null;

/**
 * Teste qu'un contexte WebGL matériel est disponible (pas de rendu logiciel : failIfMajorPerformanceCaveat).
 * Résultat mémorisé. Avec ?immersion=full (test), le rendu logiciel est accepté.
 */
export function checkWebGL(): boolean {
  if (typeof window === "undefined") return false;
  if (webglOk !== null) return webglOk;
  try {
    const canvas = document.createElement("canvas");
    const options = { failIfMajorPerformanceCaveat: !isTierForcedFull() };
    const gl = (canvas.getContext("webgl2", options) ?? canvas.getContext("webgl", options)) as WebGLRenderingContext | null;
    webglOk = gl !== null;
    // On libère tout de suite le contexte de test (les navigateurs en limitent le nombre)
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglOk = false;
  }
  return webglOk;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * True si une vidéo de fond doit être remplacée par son poster (storyboard §2.3) :
 * niveau static, ou niveau lite avec économie de données / connexion lente (ou niveau lite forcé pour un test).
 */
export function shouldUsePosterOnly(tier: DeviceTier): boolean {
  if (typeof window === "undefined" || tier === "full") return false;
  if (tier === "static") return true;
  if (readForcedTier() === "lite") return true;
  const conn = (navigator as NavigatorExtras).connection;
  return Boolean(conn?.saveData) || ["slow-2g", "2g", "3g"].includes(conn?.effectiveType ?? "");
}

/** Valeur utilisée côté serveur et pendant l'hydratation. */
export const SERVER_TIER: DeviceTier = "full";

export function getDeviceTier(): DeviceTier {
  if (typeof window === "undefined") return SERVER_TIER;
  const forced = readForcedTier();
  if (forced) return forced;
  if (prefersReducedMotion()) return "static";
  if (isDowngraded()) return "lite";

  const nav = navigator as NavigatorExtras;
  const conn = nav.connection;
  const slowConnection = Boolean(conn?.saveData) || ["slow-2g", "2g", "3g"].includes(conn?.effectiveType ?? "");
  // Safari/iOS n'expose ni deviceMemory ni connection : valeur inconnue = pas de pénalité
  const lowMemory = nav.deviceMemory !== undefined && nav.deviceMemory < 4;
  const fewCores = nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency < 4;
  return slowConnection || lowMemory || fewCores ? "lite" : "full";
}
