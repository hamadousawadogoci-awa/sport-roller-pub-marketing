-- Étape 5, lot F : suivi d'un devis sans compte par lien secret.
-- Ajout seulement (aucune donnée modifiée). Seule l'empreinte SHA-256 du jeton est stockée, jamais le jeton.

-- AlterTable
ALTER TABLE "quotes" ADD COLUMN     "guestTokenHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "quotes_guestTokenHash_key" ON "quotes"("guestTokenHash");

-- Ajout manuel : la colonne n'accepte qu'une empreinte SHA-256 en hexadécimal (64 caractères),
-- ce qui empêche d'y enregistrer par erreur le jeton en clair (43 caractères base64url).
ALTER TABLE "quotes"
  ADD CONSTRAINT "quotes_guest_token_hash_check" CHECK ("guestTokenHash" IS NULL OR "guestTokenHash" ~ '^[0-9a-f]{64}$');
