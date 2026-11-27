// Contrat commun à tous les agrégateurs de paiement (étape 8). Module pur, sans accès à la base.
// Le reste du site ne connaît QUE ces types : changer d'agrégateur = écrire un nouvel adaptateur
// (comme src/lib/payment/saspay.ts) qui respecte l'interface PaymentProvider.
//
// Règles (CLAUDE.md §7) : montants en entiers FCFA (XOF) ; paiement confirmé UNIQUEMENT par le webhook signé ;
// aucune donnée de carte ne transite par le site (page de paiement hébergée par l'agrégateur).

/** Mode de fonctionnement : "test" = bac à sable de l'agrégateur (aucun argent réel), "live" = paiements réels. */
export type PaymentMode = "test" | "live";

/** Statut normalisé d'une transaction chez l'agrégateur. UNKNOWN = valeur non reconnue (traitée comme « pas de décision »). */
export type ProviderTransactionStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "UNKNOWN";

/** Demande de page de paiement hébergée. `amount` en entier FCFA, toujours recalculé côté serveur. */
export type CheckoutRequest = {
  /** Notre référence de paiement (PAY-…), recopiée dans les métadonnées pour retrouver le paiement au webhook. */
  paymentReference: string;
  amount: number;
  currency: "XOF";
  description: string;
  customer: { name: string; email: string; phone: string | null };
  /** Page de retour du site (n'affiche que l'état lu en base, ne confirme jamais rien). */
  returnUrl: string;
  /** Fin de validité de la page de paiement. */
  expiresAt: Date;
};

export type CheckoutSession = {
  /** Identifiant de la session chez l'agrégateur. */
  sessionId: string;
  /** Page de paiement hébergée vers laquelle rediriger le client (https uniquement). */
  checkoutUrl: string;
};

/** Requête webhook reçue, telle quelle : corps BRUT (octets exacts) et en-têtes. */
export type WebhookRequest = {
  rawBody: Buffer;
  headers: Headers;
  now: Date;
};

export type SignatureCheck =
  | { ok: true }
  | {
      ok: false;
      /** NO_SECRET : secret non configuré (on refuse toujours) ; MISSING : en-têtes absents ; STALE : horodatage hors tolérance. */
      reason: "NO_SECRET" | "MISSING" | "BAD_FORMAT" | "STALE" | "MISMATCH";
    };

/** Événement webhook interprété (après vérification de la signature). */
export type WebhookEvent = {
  /** Nom de l'événement chez l'agrégateur (ex. "transaction.success"). */
  type: string;
  /** true si l'événement concerne une transaction d'encaissement (sinon : ignoré, réponse 200). */
  isTransactionEvent: boolean;
  transactionId: string | null;
  /** Statut annoncé par l'événement (le statut faisant foi est relu par fetchTransaction). */
  announcedStatus: ProviderTransactionStatus;
  /** Montant annoncé en entier FCFA (null si absent ou non entier). */
  amount: number | null;
  currency: string | null;
  /** Moyen de paiement normalisé (orange_money, mtn_momo, moov_money, wave, card) ou code brut de l'agrégateur. */
  method: string | null;
};

/** Transaction relue auprès de l'agrégateur (source de vérité, jamais le navigateur). */
export type ProviderTransaction = {
  id: string;
  status: ProviderTransactionStatus;
  /** Montant demandé, en entier FCFA (null si absent ou non entier → refusé). */
  amount: number | null;
  currency: string | null;
  /** Notre référence PAY-… lue dans les métadonnées (null si absente). */
  paymentReference: string | null;
  /** "INBOUND" pour un encaissement, si l'agrégateur le précise. */
  direction: string | null;
  method: string | null;
  /** Extrait brut (sans secret) conservé dans Payment.rawWebhook pour l'historique. */
  raw: unknown;
};

/** Erreur d'appel à l'agrégateur. `retryable` : panne réseau / 5xx / 429 (le webhook répond 503 pour être relivré). */
export class PaymentProviderError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly httpStatus: number | null = null,
    readonly retryable = false,
  ) {
    super(message);
    this.name = "PaymentProviderError";
  }
}

/**
 * Interface à respecter par chaque adaptateur d'agrégateur.
 * - createCheckout : crée une page de paiement hébergée ;
 * - verifyWebhookSignature : vérifie la signature sur le corps BRUT (refus si secret absent : jamais accepté par défaut) ;
 * - parseWebhookEvent : lit l'événement (après signature valide) ;
 * - fetchTransaction : relit la transaction chez l'agrégateur (statut, montant, devise, référence) ;
 * - cancelCheckout : annule une page de paiement encore ouverte (au mieux, sans garantie).
 */
export interface PaymentProvider {
  readonly id: string;
  readonly mode: PaymentMode;
  createCheckout(request: CheckoutRequest): Promise<CheckoutSession>;
  verifyWebhookSignature(request: WebhookRequest): SignatureCheck;
  parseWebhookEvent(rawBody: Buffer): WebhookEvent | null;
  fetchTransaction(transactionId: string): Promise<ProviderTransaction>;
  cancelCheckout(sessionId: string): Promise<void>;
}
