// Connexion à la base (Prisma 7 + pilote pg) — à n'importer que côté serveur.
// DATABASE_URL = pooler Supabase en mode Transaction (port 6543).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL manquant dans .env.local");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// Un seul client réutilisé, même quand Next recharge le code en développement.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
