// Donne le rôle ADMIN à un compte existant (créé au préalable via /inscription).
// Lancement : npm run admin:promote -- adresse@exemple.com
// Pour retirer le rôle : npm run admin:promote -- adresse@exemple.com --retirer
import { db } from "./script-client";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const demote = process.argv.includes("--retirer");
  if (!email || !email.includes("@")) {
    console.error("Usage : npm run admin:promote -- adresse@exemple.com [--retirer]");
    process.exitCode = 1;
    return;
  }

  const profile = await db.profile.findUnique({ where: { email } });
  if (!profile) {
    console.error(`Aucun compte trouvé pour ${email}. Créez d'abord le compte sur /inscription.`);
    process.exitCode = 1;
    return;
  }

  const role = demote ? "CLIENT" : "ADMIN";
  await db.profile.update({ where: { id: profile.id }, data: { role } });
  console.log(`${email} a maintenant le rôle ${role}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
