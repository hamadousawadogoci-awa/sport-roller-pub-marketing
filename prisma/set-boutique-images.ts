// Renseigne le champ « images » des articles de la boutique à partir de public/media/boutique/<slug>-<couleur>.webp
// (ou <slug>.webp). Ne touche à aucun autre champ. Sauvegarde les anciennes valeurs dans images-backup/.
// Essai à blanc : npm run db:images -- --dry   |   Application : npm run db:images
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { db } from "./script-client";

const COLORS = ["noir", "blanc", "multicolore"];
const DIR = "public/media/boutique";
const SLUGS = [
  "rollers-adulte", "rollers-enfant", "protection-complete-adulte", "protection-complete-enfant",
  "pack-roller-casque-adulte", "pack-roller-casque-enfant", "skateboard", "trottinette", "gourde",
];

async function main() {
  const dry = process.argv.includes("--dry");
  const backup: Record<string, string[]> = {};
  for (const slug of SLUGS) {
    const files = [...COLORS.map((c) => `${slug}-${c}.webp`), `${slug}.webp`].filter((f) => existsSync(`${DIR}/${f}`));
    if (!files.length) { console.log(`- ${slug} : aucune image, ignoré`); continue; }
    const product = await db.product.findUnique({ where: { slug }, select: { id: true, images: true } });
    if (!product) { console.log(`- ${slug} : absent de la base, ignoré`); continue; }
    backup[slug] = product.images;
    const images = files.map((f) => `/media/boutique/${f}`);
    console.log(`- ${slug} : ${product.images.length} → ${images.length} image(s)`);
    if (!dry) await db.product.update({ where: { id: product.id }, data: { images } });
  }
  if (!dry) {
    mkdirSync("images-backup", { recursive: true });
    writeFileSync(`images-backup/products-images-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2));
  }
  console.log(dry ? "Essai à blanc : rien n'a été écrit." : "Terminé.");
}

main().finally(() => db.$disconnect());
