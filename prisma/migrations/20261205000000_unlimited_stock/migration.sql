-- Ajouts seulement (valeurs par défaut) : aucune ligne existante ne change de comportement.
ALTER TABLE "products" ADD COLUMN "unlimitedStock" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "products" ADD COLUMN "priceIsFrom" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "orders" ADD COLUMN "priceToConfirm" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "order_items" ADD COLUMN "stockSkipped" BOOLEAN NOT NULL DEFAULT false;
