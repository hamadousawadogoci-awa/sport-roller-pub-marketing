-- CreateEnum
CREATE TYPE "DurationUnit" AS ENUM ('HOUR', 'DAY', 'WEEK', 'MONTH');

-- DropIndex
DROP INDEX "quotes_status_idx";

-- AlterTable
ALTER TABLE "quotes" ADD COLUMN     "acceptedAt" TIMESTAMPTZ(3),
ADD COLUMN     "agentsCount" INTEGER,
ADD COLUMN     "consentContact" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'XOF',
ADD COLUMN     "depositAmount" INTEGER,
ADD COLUMN     "desiredDate" DATE,
ADD COLUMN     "durationUnit" "DurationUnit",
ADD COLUMN     "durationValue" INTEGER,
ADD COLUMN     "ipHash" TEXT,
ADD COLUMN     "otherLocation" TEXT,
ADD COLUMN     "paidAt" TIMESTAMPTZ(3),
ADD COLUMN     "quantity" INTEGER,
ADD COLUMN     "quantityUnit" TEXT,
ADD COLUMN     "rejectedAt" TIMESTAMPTZ(3),
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'SERVICE_PAGE';

-- CreateTable
CREATE TABLE "quote_zones" (
    "quoteId" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "quartiers" TEXT[],

    CONSTRAINT "quote_zones_pkey" PRIMARY KEY ("quoteId","zoneId")
);

-- CreateTable
CREATE TABLE "reference_counters" (
    "prefix" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "reference_counters_pkey" PRIMARY KEY ("prefix","year")
);

-- CreateIndex
CREATE INDEX "quote_zones_zoneId_idx" ON "quote_zones"("zoneId");

-- CreateIndex
CREATE INDEX "quotes_status_createdAt_idx" ON "quotes"("status", "createdAt");

-- CreateIndex
CREATE INDEX "quotes_contactEmail_idx" ON "quotes"("contactEmail");

-- CreateIndex
CREATE INDEX "quotes_contactPhone_createdAt_idx" ON "quotes"("contactPhone", "createdAt");

-- CreateIndex
CREATE INDEX "quotes_ipHash_createdAt_idx" ON "quotes"("ipHash", "createdAt");

-- AddForeignKey
ALTER TABLE "quote_zones" ADD CONSTRAINT "quote_zones_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_zones" ADD CONSTRAINT "quote_zones_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ═══════════════════════════════════════════════════════════════════════════
-- Ajouts manuels (non générés par Prisma)
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. Garde-fous métier sur les devis (la base refuse les valeurs impossibles, même en cas de bug).
ALTER TABLE "quotes"
  ADD CONSTRAINT "quotes_quantity_check" CHECK ("quantity" IS NULL OR "quantity" > 0),
  ADD CONSTRAINT "quotes_duration_value_check" CHECK ("durationValue" IS NULL OR "durationValue" > 0),
  ADD CONSTRAINT "quotes_agents_count_check" CHECK ("agentsCount" IS NULL OR "agentsCount" BETWEEN 1 AND 1000),
  ADD CONSTRAINT "quotes_source_check" CHECK ("source" IN ('SERVICE_PAGE', 'FREE_FORM')),
  ADD CONSTRAINT "quotes_deposit_amount_check" CHECK (
    "depositAmount" IS NULL
    OR ("depositAmount" >= 0 AND ("pricedAmount" IS NULL OR "depositAmount" <= "pricedAmount"))
  ),
  -- Email toujours en minuscules (normalisation faite côté serveur ; la base vérifie).
  ADD CONSTRAINT "quotes_contact_email_lower_check" CHECK ("contactEmail" IS NULL OR "contactEmail" = lower("contactEmail")),
  -- Un devis chiffré, accepté ou payé a forcément une date de chiffrage.
  ADD CONSTRAINT "quotes_priced_at_check" CHECK ("status" IN ('REQUESTED', 'REJECTED') OR "pricedAt" IS NOT NULL);

ALTER TABLE "reference_counters"
  ADD CONSTRAINT "reference_counters_value_check" CHECK ("value" >= 0);

-- 2. Sécurité : nouvelles tables verrouillées comme les autres (RLS activée, aucun droit pour l'API publique).
ALTER TABLE "quote_zones" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reference_counters" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE public.quote_zones, public.reference_counters FROM anon, authenticated;
  END IF;
END $$;
