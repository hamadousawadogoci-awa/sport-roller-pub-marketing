// Données de départ : recopiées depuis src/content/ (sources uniques validées à l'étape 3).
// Rien n'est inventé ici. Relançable sans créer de doublons (clé = slug).
//
// NON DESTRUCTIF : le seed CRÉE seulement ce qui manque et ne modifie JAMAIS une ligne existante
// (prestations, formules, tarifs, textes changés dans l'admin restent intacts). Il ne supprime rien.
// `upsert` avec `update: {}` = « créer si absent, sinon ne rien faire » (sans erreur si deux lancements se croisent).
// Pour appliquer une nouvelle valeur de src/content/ à une ligne existante : passer par l'admin.
// Lancement : npm run db:seed
import { db } from "./script-client";
import { communes } from "../src/content/communes";
import { services } from "../src/content/services";
import { cours, niveaux } from "../src/content/cours";

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** Compteur des lignes créées par table (les lignes déjà présentes sont laissées telles quelles). */
const created = { communes: 0, prestations: 0, formules: 0, niveaux: 0 };

async function createIfMissing(table: keyof typeof created, exists: () => Promise<unknown>, create: () => Promise<unknown>) {
  if (await exists()) return;
  await create();
  created[table] += 1;
}

async function main() {
  // Communes (ordre imposé par CLAUDE.md §8 bis)
  for (const [i, c] of communes.entries()) {
    const data = { name: c.name, quartiers: c.quartiers ?? [], hasCourses: c.hasCourses, sortOrder: i, city: "Abidjan" };
    await createIfMissing(
      "communes",
      () => db.zone.findUnique({ where: { slug: c.slug }, select: { id: true } }),
      () => db.zone.upsert({ where: { slug: c.slug }, update: {}, create: { slug: c.slug, ...data } }),
    );
  }

  // Prestations pub (7) : toutes « sur devis » à la création (décision du 2026-11-25) ; l'admin peut ensuite les modifier.
  // (L'ancienne suppression de « animation-commerciale », fusion 8 → 7 déjà appliquée, est retirée : le seed ne supprime plus rien.)
  for (const [i, s] of services.entries()) {
    const data = { name: s.nom, shortDescription: s.court, pricingMode: "QUOTE_ONLY" as const, basePrice: null, sortOrder: i };
    await createIfMissing(
      "prestations",
      () => db.service.findUnique({ where: { slug: s.slug }, select: { id: true } }),
      () => db.service.upsert({ where: { slug: s.slug }, update: {}, create: { slug: s.slug, ...data } }),
    );
  }

  // Formules de cours (prix en entiers FCFA ; absent = sur demande)
  for (const [i, c] of cours.entries()) {
    const data = {
      name: c.nom,
      description: c.description,
      price: c.prixFCFA ?? null,
      priceUnit: c.unite ?? null,
      requiresAddress: c.slug === "domicile",
      isGroup: c.slug === "collectif",
      sortOrder: i,
    };
    await createIfMissing(
      "formules",
      () => db.courseType.findUnique({ where: { slug: c.slug }, select: { id: true } }),
      () => db.courseType.upsert({ where: { slug: c.slug }, update: {}, create: { slug: c.slug, ...data } }),
    );
  }

  // Niveaux
  for (const [i, name] of niveaux.entries()) {
    const slug = slugify(name);
    await createIfMissing(
      "niveaux",
      () => db.level.findUnique({ where: { slug }, select: { id: true } }),
      () => db.level.upsert({ where: { slug }, update: {}, create: { slug, name, sortOrder: i } }),
    );
  }

  const [z, s, c, l] = await Promise.all([db.zone.count(), db.service.count(), db.courseType.count(), db.level.count()]);
  console.log(`Données de départ OK : ${z} communes, ${s} prestations, ${c} formules de cours, ${l} niveaux.`);
  console.log(
    `Créées par ce lancement : ${created.communes} communes, ${created.prestations} prestations, ${created.formules} formules, ${created.niveaux} niveaux (les lignes existantes n'ont pas été modifiées).`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
