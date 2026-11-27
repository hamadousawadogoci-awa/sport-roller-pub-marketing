// Configuration Prisma 7 : les variables viennent de .env.local (jamais écrites ici).
// Les migrations passent par DIRECT_URL (pooler Supabase, mode Session, port 5432).
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: ".env.local", quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Pas de env() ici : il bloque « prisma generate » (donc « npm install ») quand la variable
    // n'est pas encore disponible. Les migrations, elles, exigent toujours DIRECT_URL.
    url: process.env.DIRECT_URL ?? "",
  },
});
