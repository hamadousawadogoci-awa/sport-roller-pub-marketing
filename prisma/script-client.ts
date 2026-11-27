// Client Prisma pour les scripts lancés en ligne de commande (seed, promotion admin).
// Charge .env.local et passe par DIRECT_URL (mode Session), adapté aux scripts.
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: ".env.local", quiet: true });

const connectionString = process.env.DIRECT_URL;
if (!connectionString) throw new Error("DIRECT_URL manquant dans .env.local");

export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
