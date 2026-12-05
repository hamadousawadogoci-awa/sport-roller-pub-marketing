// Réglages du paiement en ligne lus dans les variables d'environnement (.env.local / hébergeur).
// Aucun secret dans le code. Tant qu'une valeur obligatoire manque, le paiement en ligne est DÉSACTIVÉ :
// le site l'indique au client, et le webhook refuse toute requête (jamais de signature acceptée par défaut).
//
// Variables (voir .env.example) :
// - PAYMENT_PROVIDER         : "saspay" (seul agrégateur branché) ; vide = paiement désactivé ;
// - PAYMENT_MODE             : "test" (défaut, bac à sable SasPay, aucun argent réel) ou "live" (paiements réels) ;
// - PAYMENT_API_KEY          : clé API secrète SasPay (sk_test_… en test, sk_live_… en réel) ;
// - PAYMENT_WEBHOOK_SECRET   : secret de signature du webhook (tableau de bord SasPay → Développeur → Webhooks) ;
// - PAYMENT_SESSION_MINUTES  : durée de validité d'une page de paiement (défaut 30, bornes 10 à 1440) ;
// - PAYMENT_LINK_SECRET      : secret du site (≥ 32 caractères) qui signe les liens de paiement des clients sans compte ;
// - PAYMENT_FEE_MODE         : qui paie les frais SasPay — "DEDUCTED" (défaut : l'entreprise) ou "ADD_ON" (le client).
import type { PaymentMode, PaymentProvider } from "./types";
import { createSaspayProvider, SASPAY_PROVIDER_ID, type SaspayFeeMode } from "./saspay";

type Env = Readonly<Record<string, string | undefined>>;

export const DEFAULT_PAYMENT_SESSION_MINUTES = 30;
const SESSION_MIN = 10;
const SESSION_MAX = 1440;
export const MIN_LINK_SECRET_LENGTH = 32;

export type PaymentSettings =
  | { enabled: true; provider: typeof SASPAY_PROVIDER_ID; mode: PaymentMode; apiKey: string; webhookSecret: string }
  | { enabled: false; reason: string; mode: PaymentMode };

const clean = (v: string | undefined) => v?.trim() ?? "";

/** Lit et vérifie les réglages. Toute incohérence → paiement désactivé (avec la raison, pour les journaux). */
export function paymentSettingsFromEnv(env: Env = process.env): PaymentSettings {
  const rawMode = clean(env.PAYMENT_MODE).toLowerCase();
  if (rawMode && rawMode !== "test" && rawMode !== "live") {
    return { enabled: false, mode: "test", reason: "PAYMENT_MODE doit valoir « test » ou « live »" };
  }
  // Mode réel seulement s'il est demandé explicitement.
  const mode: PaymentMode = rawMode === "live" ? "live" : "test";
  // Garde-fou : sur Vercel, l'argent réel est réservé à la Production (VERCEL_ENV est fourni par Vercel).
  const vercelEnv = clean(env.VERCEL_ENV);
  if (mode === "live" && vercelEnv && vercelEnv !== "production") {
    return { enabled: false, mode, reason: "PAYMENT_MODE=live refusé hors Production" };
  }
  const provider = clean(env.PAYMENT_PROVIDER).toLowerCase();
  if (!provider) return { enabled: false, mode, reason: "PAYMENT_PROVIDER vide" };
  if (provider !== SASPAY_PROVIDER_ID) return { enabled: false, mode, reason: `Agrégateur « ${provider} » non pris en charge` };
  const apiKey = clean(env.PAYMENT_API_KEY);
  const webhookSecret = clean(env.PAYMENT_WEBHOOK_SECRET);
  if (!apiKey) return { enabled: false, mode, reason: "PAYMENT_API_KEY vide" };
  if (!webhookSecret) return { enabled: false, mode, reason: "PAYMENT_WEBHOOK_SECRET vide" };
  // Garde-fou : une clé de production avec le mode test (ou l'inverse) signale une erreur de configuration.
  if (mode === "test" && apiKey.startsWith("sk_live_")) return { enabled: false, mode, reason: "Clé sk_live_ avec PAYMENT_MODE=test" };
  if (mode === "live" && apiKey.startsWith("sk_test_")) return { enabled: false, mode, reason: "Clé sk_test_ avec PAYMENT_MODE=live" };
  return { enabled: true, provider: SASPAY_PROVIDER_ID, mode, apiKey, webhookSecret };
}

/** Durée de validité d'une page de paiement (minutes), bornée à 10..1440 ; défaut 30. */
export function paymentSessionMinutes(env: Env = process.env): number {
  const raw = clean(env.PAYMENT_SESSION_MINUTES);
  if (!/^\d{1,5}$/.test(raw)) return DEFAULT_PAYMENT_SESSION_MINUTES;
  return Math.min(SESSION_MAX, Math.max(SESSION_MIN, Number(raw)));
}

/** Secret des liens de paiement « sans compte » ; null s'il est absent ou trop court (paiement invité désactivé). */
export function paymentLinkSecret(env: Env = process.env): string | null {
  const s = clean(env.PAYMENT_LINK_SECRET);
  return s.length >= MIN_LINK_SECRET_LENGTH ? s : null;
}

let cached: { key: string; provider: PaymentProvider } | null = null;

/** Adaptateur de l'agrégateur configuré, ou null si le paiement en ligne est désactivé (raison journalisée). */
export function getPaymentProvider(env: Env = process.env): PaymentProvider | null {
  const settings = paymentSettingsFromEnv(env);
  if (!settings.enabled) return null;
  const feeMode = paymentFeeMode(env);
  const key = `${settings.provider}|${settings.mode}|${settings.apiKey}|${settings.webhookSecret}|${feeMode}`;
  if (cached?.key !== key) {
    cached = { key, provider: createSaspayProvider({ mode: settings.mode, apiKey: settings.apiKey, webhookSecret: settings.webhookSecret, feeMode }) };
  }
  return cached.provider;
}

/** Qui paie les frais de l'agrégateur ; défaut DEDUCTED (frais à la charge de l'entreprise, décision du client 2026-11-28). */
export function paymentFeeMode(env: Env = process.env): SaspayFeeMode {
  return clean(env.PAYMENT_FEE_MODE).toUpperCase() === "ADD_ON" ? "ADD_ON" : "DEDUCTED";
}

/** Vrai si le paiement en ligne peut être proposé (agrégateur configuré). */
export function isOnlinePaymentEnabled(env: Env = process.env): boolean {
  return paymentSettingsFromEnv(env).enabled;
}
