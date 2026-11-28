-- Devis instantané (/pub/devis) : prix calculé, acompte payé en ligne → réservation confirmée.
-- AJOUTS SEULEMENT : aucune donnée modifiée ni supprimée.

-- Nouveaux statuts de devis (Prisma : enum QuoteStatus).
ALTER TYPE "QuoteStatus" ADD VALUE IF NOT EXISTS 'CONFIRMED';
ALTER TYPE "QuoteStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- Date d'annulation par l'entreprise.
ALTER TABLE "quotes" ADD COLUMN "cancelledAt" TIMESTAMPTZ(3);

-- Nouvelle origine « INSTANT ». Comparaisons en texte (::text) : les nouvelles valeurs d'enum
-- ne peuvent pas être utilisées dans la même transaction que leur création.
ALTER TABLE "quotes" DROP CONSTRAINT "quotes_source_check";
ALTER TABLE "quotes"
  ADD CONSTRAINT "quotes_source_check" CHECK ("source" IN ('SERVICE_PAGE', 'FREE_FORM', 'INSTANT'));

-- Un devis annulé avant chiffrage n'a pas de date de chiffrage.
ALTER TABLE "quotes" DROP CONSTRAINT "quotes_priced_at_check";
ALTER TABLE "quotes"
  ADD CONSTRAINT "quotes_priced_at_check" CHECK ("status"::text IN ('REQUESTED', 'REJECTED', 'CANCELLED') OR "pricedAt" IS NOT NULL);
