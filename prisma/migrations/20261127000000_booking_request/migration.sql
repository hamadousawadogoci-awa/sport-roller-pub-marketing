-- Étape 6 : demandes de réservation de cours enregistrées en base.
-- Ajouts seulement (aucune donnée modifiée ni supprimée). Généré par comparaison ancien/nouveau schéma,
-- puis complété à la main (contraintes que Prisma ne sait pas exprimer).

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "consentContact" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "ipHash" TEXT;

-- CreateIndex
CREATE INDEX "bookings_contactEmail_idx" ON "bookings"("contactEmail");

-- CreateIndex
CREATE INDEX "bookings_contactPhone_createdAt_idx" ON "bookings"("contactPhone", "createdAt");

-- CreateIndex
CREATE INDEX "bookings_ipHash_createdAt_idx" ON "bookings"("ipHash", "createdAt");


-- ═══════════════════════════════════════════════════════════════════════════
-- Ajouts manuels (non générés par Prisma)
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. Garde-fous : la base refuse les valeurs impossibles, même en cas de bug.
ALTER TABLE "bookings"
  -- Email toujours en minuscules (normalisation faite côté serveur ; la base vérifie).
  ADD CONSTRAINT "bookings_contact_email_lower_check" CHECK ("contactEmail" IS NULL OR "contactEmail" = lower("contactEmail")),
  ADD CONSTRAINT "bookings_participant_age_check" CHECK ("participantAge" IS NULL OR "participantAge" BETWEEN 1 AND 99),
  -- Seule une empreinte SHA-256 (hex) est acceptée : impossible d'y enregistrer une IP en clair.
  ADD CONSTRAINT "bookings_ip_hash_check" CHECK ("ipHash" IS NULL OR "ipHash" ~ '^[0-9a-f]{64}$');

-- 2. Un même téléphone ne peut avoir qu'une réservation active (en attente ou confirmée) par créneau,
--    même en cas de clics simultanés (le serveur vérifie aussi, avec un message clair).
CREATE UNIQUE INDEX "bookings_session_phone_active_key"
  ON "bookings" ("sessionId", "contactPhone")
  WHERE "sessionId" IS NOT NULL AND "status" IN ('PENDING_PAYMENT', 'CONFIRMED');
