// Tests RÉELS en base : réponse du client à un devis chiffré (PRICED → ACCEPTED | REJECTED).
// Propriété (compte en session ou lien de suivi), transition atomique (clics simultanés), validité, notifications.
// Lancement : npm test (base de .env.local). Toutes les données créées sont effacées à la fin.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

type Decisions = typeof import("@/server/quote-decisions");
type Db = (typeof import("@/lib/db"))["db"];

const enabled = Boolean(process.env.DATABASE_URL);
const TAG = `t${randomUUID().slice(0, 8)}`;
const NOW = new Date();
const IN_A_MONTH = new Date(NOW.getTime() + 30 * 24 * 3600 * 1000);

let db: Db;
let D: Decisions;
let hashGuest: (t: string) => string;
let ready = false;
const quoteIds: string[] = [];
const authUserIds: string[] = [];

const newToken = () => randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "").slice(0, 11);

async function createQuote(opts: { profileId?: string | null; status?: "REQUESTED" | "PRICED" | "ACCEPTED" | "PAID" | "REJECTED"; validUntil?: Date | null; pricedAmount?: number | null } = {}) {
  const token = newToken();
  const reference = `DV-1999-${randomInt(100000, 999999)}`;
  const q = await db.quote.create({
    data: {
      reference,
      profileId: opts.profileId ?? null,
      contactName: "Client Test",
      contactPhone: "+2250700000000",
      contactEmail: `${TAG}-quote@example.com`,
      message: "Test de réponse au devis",
      status: opts.status ?? "PRICED",
      pricedAmount: opts.pricedAmount === undefined ? 150_000 : opts.pricedAmount,
      pricedAt: NOW,
      validUntil: opts.validUntil === undefined ? IN_A_MONTH : opts.validUntil,
      guestTokenHash: hashGuest(token),
    },
    select: { id: true },
  });
  quoteIds.push(q.id);
  return { id: q.id, reference, token };
}

async function createAuthUser(email: string): Promise<string | null> {
  const id = randomUUID();
  try {
    await db.$executeRaw`INSERT INTO auth.users ("id", "email", "email_confirmed_at") VALUES (${id}::uuid, ${email}, ${new Date()})`;
    authUserIds.push(id);
    await db.profile.upsert({ where: { id }, update: {}, create: { id, email } });
    return id;
  } catch (e) {
    console.warn("[test] compte de test impossible à créer :", e instanceof Error ? e.message : e);
    return null;
  }
}

const quoteRow = (id: string) => db.quote.findUniqueOrThrow({ where: { id }, select: { status: true, acceptedAt: true, rejectedAt: true, rejectionReason: true, pricedAmount: true } });
const notificationsOf = (id: string) => db.notification.findMany({ where: { meta: { path: ["id"], equals: id } }, select: { recipient: true, meta: true, body: true } });
const codeOf = (r: Awaited<ReturnType<Decisions["decideQuote"]>>) => (r.ok ? "OK" : r.code);

describe("réponse au devis en base", { skip: !enabled && "DATABASE_URL absent" }, () => {
  before(async () => {
    ({ db } = await import("@/lib/db"));
    D = await import("@/server/quote-decisions");
    hashGuest = (await import("@/lib/quotes/guest-token")).hashGuestToken;
    ready = true;
  });

  after(async () => {
    if (!db) return;
    if (ready && quoteIds.length) {
      await db.$executeRaw`DELETE FROM "notifications" WHERE "meta"->>'id' = ANY(${quoteIds})`;
      await db.quote.deleteMany({ where: { id: { in: quoteIds } } });
    }
    if (authUserIds.length) {
      await db.profile.deleteMany({ where: { id: { in: authUserIds } } });
      await db.$executeRaw`DELETE FROM auth.users WHERE "id" = ANY(${authUserIds}::uuid[])`;
    }
    await db.$disconnect();
  });

  test("lien de suivi : acceptation PRICED → ACCEPTED, prix inchangé, notifications entreprise + client", async () => {
    const q = await createQuote();
    const r = await D.decideQuote({ reference: q.reference, decision: "accept", token: q.token }, { profileId: null });
    assert.ok(r.ok, JSON.stringify(r));
    const row = await quoteRow(q.id);
    assert.equal(row.status, "ACCEPTED");
    assert.ok(row.acceptedAt);
    assert.equal(row.pricedAmount, 150_000);
    const notes = await notificationsOf(q.id);
    assert.equal(notes.length, 2);
    const audiences = notes.map((n) => (n.meta as { audience: string }).audience).sort();
    assert.deepEqual(audiences, ["client", "company"]);
    assert.ok(notes.every((n) => !n.body.includes(q.token)), "le jeton n'est jamais écrit en base");
    // Rejouer : plus en attente de réponse, aucune nouvelle notification.
    assert.equal(codeOf(await D.decideQuote({ reference: q.reference, decision: "accept", token: q.token }, { profileId: null })), "NOT_PENDING");
    assert.equal(codeOf(await D.decideQuote({ reference: q.reference, decision: "reject", token: q.token }, { profileId: null })), "NOT_PENDING");
    assert.equal((await notificationsOf(q.id)).length, 2);
  });

  test("propriété : mauvais jeton, sans preuve ou compte d'un autre → NOT_FOUND, devis inchangé", async () => {
    const q = await createQuote();
    assert.equal(codeOf(await D.decideQuote({ reference: q.reference, decision: "accept", token: "A".repeat(43) }, { profileId: null })), "NOT_FOUND");
    assert.equal(codeOf(await D.decideQuote({ reference: q.reference, decision: "accept" }, { profileId: null })), "NOT_FOUND");
    assert.equal(codeOf(await D.decideQuote({ reference: q.reference, decision: "accept" }, { profileId: randomUUID() })), "NOT_FOUND");
    assert.equal(codeOf(await D.decideQuote({ reference: q.reference, decision: "accept", amount: 1, token: q.token }, { profileId: null })), "INVALID");
    assert.equal((await quoteRow(q.id)).status, "PRICED");
    assert.equal((await notificationsOf(q.id)).length, 0);
  });

  test("compte en session : son devis seulement ; refus avec motif enregistré", async (t) => {
    const userA = await createAuthUser(`${TAG}-a@example.com`);
    const userB = await createAuthUser(`${TAG}-b@example.com`);
    if (!userA || !userB) return t.skip("comptes de test impossibles à créer sur cette base");
    const q = await createQuote({ profileId: userA });
    assert.equal(codeOf(await D.decideQuote({ reference: q.reference, decision: "reject" }, { profileId: userB })), "NOT_FOUND");
    const r = await D.decideQuote({ reference: q.reference, decision: "reject", reason: "Budget dépassé" }, { profileId: userA });
    assert.ok(r.ok, JSON.stringify(r));
    const row = await quoteRow(q.id);
    assert.equal(row.status, "REJECTED");
    assert.ok(row.rejectedAt);
    assert.equal(row.rejectionReason, "Refusé par le client : Budget dépassé");
    const client = (await notificationsOf(q.id)).find((n) => (n.meta as { audience: string }).audience === "client");
    assert.ok(client && !client.body.includes("Budget dépassé"), "motif non renvoyé au client");
  });

  test("statuts : seul PRICED accepte une réponse ; devis expiré non acceptable mais refusable", async () => {
    for (const status of ["REQUESTED", "ACCEPTED", "PAID", "REJECTED"] as const) {
      const q = await createQuote({ status });
      assert.equal(codeOf(await D.decideQuote({ reference: q.reference, decision: "accept", token: q.token }, { profileId: null })), "NOT_PENDING", status);
      assert.equal((await quoteRow(q.id)).status, status);
    }
    const expired = await createQuote({ validUntil: new Date(NOW.getTime() - 1000) });
    assert.equal(codeOf(await D.decideQuote({ reference: expired.reference, decision: "accept", token: expired.token }, { profileId: null })), "EXPIRED");
    assert.equal((await quoteRow(expired.id)).status, "PRICED");
    assert.ok((await D.decideQuote({ reference: expired.reference, decision: "reject", token: expired.token }, { profileId: null })).ok);
    const noPrice = await createQuote({ pricedAmount: null });
    assert.equal(codeOf(await D.decideQuote({ reference: noPrice.reference, decision: "accept", token: noPrice.token }, { profileId: null })), "NO_PRICE");
  });

  test("clics simultanés (accepter et refuser en même temps) : une seule réponse passe", async () => {
    const q = await createQuote();
    const input = (decision: "accept" | "reject") => ({ reference: q.reference, decision, token: q.token });
    const results = await Promise.all([
      D.decideQuote(input("accept"), { profileId: null }),
      D.decideQuote(input("reject"), { profileId: null }),
      D.decideQuote(input("accept"), { profileId: null }),
      D.decideQuote(input("reject"), { profileId: null }),
    ]);
    const winners = results.filter((r) => r.ok);
    assert.equal(winners.length, 1, JSON.stringify(results));
    const winner = winners[0];
    assert.ok(winner && winner.ok);
    assert.equal((await quoteRow(q.id)).status, winner.status);
    assert.equal((await notificationsOf(q.id)).length, 2, "une seule paire de notifications");
  });
});
