-- Étape 5, lot B : un devis est toujours en francs CFA (CLAUDE.md §7 règle 1).
-- Ajout manuel (Prisma ne sait pas exprimer une contrainte CHECK) ; aucune donnée modifiée.
ALTER TABLE "quotes"
  ADD CONSTRAINT "quotes_currency_check" CHECK ("currency" = 'XOF');
