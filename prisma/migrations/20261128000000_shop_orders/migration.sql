-- Étape 7 : commandes de la boutique enregistrées en base.
-- Ajouts seulement (aucune donnée modifiée ni supprimée). Généré par comparaison ancien/nouveau schéma,
-- puis complété à la main (contraintes que Prisma ne sait pas exprimer).

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "cancelledAt" TIMESTAMPTZ(3),
ADD COLUMN     "consentContact" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "deliveryFee" INTEGER,
ADD COLUMN     "ipHash" TEXT,
ADD COLUMN     "stockCommittedAt" TIMESTAMPTZ(3),
ADD COLUMN     "stockRestoredAt" TIMESTAMPTZ(3),
ADD COLUMN     "subtotalAmount" INTEGER;

-- CreateIndex
CREATE INDEX "orders_status_expiresAt_idx" ON "orders"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "orders_contactEmail_idx" ON "orders"("contactEmail");

-- CreateIndex
CREATE INDEX "orders_contactPhone_createdAt_idx" ON "orders"("contactPhone", "createdAt");

-- CreateIndex
CREATE INDEX "orders_ipHash_createdAt_idx" ON "orders"("ipHash", "createdAt");

-- CreateIndex
CREATE INDEX "order_items_productVariantId_idx" ON "order_items"("productVariantId");


-- ═══════════════════════════════════════════════════════════════════════════
-- Ajouts manuels (non générés par Prisma)
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. Commandes : la base refuse les valeurs impossibles, même en cas de bug.
ALTER TABLE "orders"
  -- Monnaie unique : FCFA (règle n° 1).
  ADD CONSTRAINT "orders_currency_check" CHECK ("currency" = 'XOF'),
  -- Email toujours en minuscules (normalisation faite côté serveur ; la base vérifie).
  ADD CONSTRAINT "orders_contact_email_lower_check" CHECK ("contactEmail" IS NULL OR "contactEmail" = lower("contactEmail")),
  -- Seule une empreinte SHA-256 (hex) est acceptée : impossible d'y enregistrer une IP en clair.
  ADD CONSTRAINT "orders_ip_hash_check" CHECK ("ipHash" IS NULL OR "ipHash" ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT "orders_amounts_check" CHECK (("subtotalAmount" IS NULL OR "subtotalAmount" >= 0) AND ("deliveryFee" IS NULL OR "deliveryFee" >= 0)),
  -- Boutique : mode de remise obligatoire, total = sous-total + livraison (livraison non chiffrée = 0 dans le total).
  ADD CONSTRAINT "orders_shop_total_check" CHECK (
    "kind" <> 'SHOP' OR (
      "fulfillmentMode" IS NOT NULL
      AND "subtotalAmount" IS NOT NULL
      AND "totalAmount" = "subtotalAmount" + COALESCE("deliveryFee", 0)
    )
  ),
  -- Retrait sur place : pas de frais de livraison.
  ADD CONSTRAINT "orders_pickup_fee_check" CHECK ("fulfillmentMode" IS DISTINCT FROM 'PICKUP' OR COALESCE("deliveryFee", 0) = 0),
  -- Livraison : adresse obligatoire (la commune est vérifiée côté serveur).
  ADD CONSTRAINT "orders_delivery_address_check" CHECK ("fulfillmentMode" IS DISTINCT FROM 'DELIVERY' OR "deliveryAddress" IS NOT NULL),
  -- Payée ou livrée : date de paiement obligatoire.
  ADD CONSTRAINT "orders_paid_at_check" CHECK ("status" NOT IN ('PAID', 'FULFILLED') OR "paidAt" IS NOT NULL),
  -- Le stock ne peut être remis que s'il a été retiré.
  ADD CONSTRAINT "orders_stock_restore_check" CHECK ("stockRestoredAt" IS NULL OR "stockCommittedAt" IS NOT NULL);

-- 2. Lignes de commande : total de ligne = quantité × prix unitaire ; 1 à 20 exemplaires par article de la boutique.
ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_line_total_check" CHECK ("lineTotal"::bigint = "quantity"::bigint * "unitPrice"::bigint),
  ADD CONSTRAINT "order_items_shop_quantity_check" CHECK ("productVariantId" IS NULL OR "quantity" BETWEEN 1 AND 20),
  ADD CONSTRAINT "order_items_label_check" CHECK (length(btrim("label")) > 0);
