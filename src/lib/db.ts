// Connexion à la base (Prisma 7 + pilote pg) — à n'importer que côté serveur.
// DATABASE_URL = pooler Supabase en mode Transaction (port 6543).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL manquant (.env.local en local, variables d'environnement chez l'hébergeur)");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// Un seul client, créé au PREMIER USAGE (jamais au chargement du fichier) : « next build » charge
// les pages et les routes sans avoir besoin de la base. Gardé sur globalThis pour survivre au rechargement en développement.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function getClient(): PrismaClient {
  return (globalForPrisma.prisma ??= createClient());
}

export const db = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
