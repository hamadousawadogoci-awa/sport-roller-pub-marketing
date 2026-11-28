// Accès à l'administration : non connecté, client simple, coach, admin.
// 1) règle d'accès pure ; 2) la couche données refuse tout non-admin ; 3) chaque page et action appelle bien le contrôle.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import { evaluateAdminAccess } from "@/lib/auth-access";
import { assertAdmin } from "@/server/admin/guard";

config({ path: ".env.local", quiet: true });
const enabled = Boolean(process.env.DATABASE_URL);

describe("règle d'accès /admin", () => {
  test("non connecté : renvoyé vers la connexion", () => {
    const gate = evaluateAdminAccess(null);
    assert.equal(gate.allowed, false);
    if (!gate.allowed) {
      assert.equal(gate.reason, "UNAUTHENTICATED");
      assert.equal(gate.redirectTo, "/connexion?suite=%2Fadmin");
    }
  });

  test("client simple et coach : accès refusé", () => {
    for (const role of ["CLIENT", "COACH", "admin", ""]) {
      const gate = evaluateAdminAccess({ role });
      assert.equal(gate.allowed, false, role);
      if (!gate.allowed) assert.equal(gate.redirectTo, "/compte?acces=refuse");
      assert.throws(() => assertAdmin({ role }));
    }
    assert.throws(() => assertAdmin(null));
  });

  test("admin : accès autorisé", () => {
    assert.equal(evaluateAdminAccess({ role: "ADMIN" }).allowed, true);
    assert.doesNotThrow(() => assertAdmin({ role: "ADMIN" }));
  });
});

// Le refus a lieu avant toute requête : aucune donnée n'est lue ni écrite.
describe("couche données : un client est refusé", { skip: !enabled }, () => {
  const client = { id: "00000000-0000-0000-0000-000000000000", role: "CLIENT" };

  test("lectures et écritures", async () => {
    const content = await import("@/server/admin/content");
    const shop = await import("@/server/admin/shop");
    const schedule = await import("@/server/admin/schedule");
    const catalog = await import("@/server/admin/catalog");
    const orders = await import("@/server/admin/orders");
    const quotes = await import("@/server/admin/quotes");
    const calls: (() => Promise<unknown>)[] = [
      () => content.listPaymentsAdmin(client, { status: null, page: 1 }),
      () => content.listClientsAdmin(client, { q: "", page: 1 }),
      () => content.saveArticle(client, {}),
      () => content.deleteArticle(client, "xxxxxxxxxx"),
      () => shop.saveProduct(client, {}),
      () => shop.adjustStock(client, {}),
      () => schedule.saveCoach(client, {}),
      () => schedule.saveSession(client, {}),
      () => schedule.updateBooking(client, {}),
      () => catalog.updateService(client, {}),
      () => catalog.updateCourseType(client, {}),
      () => orders.updateOrderStatus(client, {}),
      () => quotes.priceQuote(client, {}),
      () => quotes.rejectQuote(client, {}),
      () => quotes.cancelQuote(client, {}),
    ];
    for (const call of calls) await assert.rejects(call, /réservé à l'administration/);
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

describe("contrôle présent dans chaque page et chaque action", () => {
  test("pages et mise en page /admin appellent requireAdmin()", () => {
    const files = walk("src/app/admin").filter((f) => /(page|layout)\.tsx$/.test(f));
    assert.ok(files.length > 10);
    for (const file of files) assert.match(readFileSync(file, "utf8"), /await requireAdmin\(\)/, file);
  });

  test("chaque action serveur d'administration commence par requireAdmin()", () => {
    const files = walk("src/server/admin").filter((f) => f.endsWith("-actions.ts"));
    assert.ok(files.length > 0);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      assert.match(source, /^"use server";/, file);
      for (const body of source.split(/^export async function /m).slice(1)) {
        assert.match(body, /^[^\n]*\{\n\s*const admin = await requireAdmin\(\);/, `${file} : ${body.slice(0, 40)}`);
      }
    }
  });

  test("les fichiers de logique ne sont pas des actions appelables depuis le navigateur", () => {
    for (const file of walk("src/server/admin").filter((f) => !f.endsWith("-actions.ts"))) {
      assert.doesNotMatch(readFileSync(file, "utf8"), /^["']use server["']/m, file);
    }
  });

  test("paiements : jamais de rawWebhook sélectionné", () => {
    for (const file of [...walk("src/server/admin"), ...walk("src/app/admin")]) {
      assert.doesNotMatch(readFileSync(file, "utf8"), /rawWebhook\s*:|\.rawWebhook/, file);
    }
  });
});
