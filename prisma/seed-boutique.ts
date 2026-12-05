// Ajoute les articles de départ de la boutique (src/content/boutique-articles.ts).
// NON DESTRUCTIF : crée seulement les slugs absents ; ne modifie et ne supprime rien. Relançable.
// Stock illimité : le stock de la variante reste à 0 (ignoré). Lancement : npm run db:seed:boutique
// Publier / masquer d'un coup les articles validés (published: true) : ajouter « -- --publier » ou « -- --masquer ».
import { db } from "./script-client";
import { starterArticles } from "../src/content/boutique-articles";

async function main() {
  const flag = process.argv.includes("--publier") ? true : process.argv.includes("--masquer") ? false : null;
  if (flag !== null) {
    const slugs = starterArticles.filter((a) => a.published).map((a) => a.slug);
    const { count } = await db.product.updateMany({ where: { slug: { in: slugs } }, data: { isActive: flag } });
    console.log(`Boutique : ${count} article(s) ${flag ? "publié(s)" : "masqué(s)"}.`);
    return;
  }
  let created = 0;
  for (const a of starterArticles) {
    if (await db.product.findUnique({ where: { slug: a.slug }, select: { id: true } })) continue;
    await db.product.create({
      data: {
        slug: a.slug,
        name: a.name,
        description: a.description,
        category: a.category,
        images: [],
        isActive: a.published,
        unlimitedStock: true,
        priceIsFrom: true,
        variants: { create: { sku: a.slug.toUpperCase().slice(0, 40), price: a.price, stock: 0 } },
      },
    });
    created += 1;
  }
  console.log(`Boutique : ${created} article(s) créé(s), ${starterArticles.length - created} déjà présent(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
