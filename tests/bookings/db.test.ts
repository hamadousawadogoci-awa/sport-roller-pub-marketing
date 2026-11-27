// Tests RÉELS en base des réservations (règles n° 5 et 7) : places, blocage, webhook, accès.
// Lancement : npm test (base de .env.local). Toutes les données créées sont effacées à la fin.
// Prérequis : migration 20261127000000_booking_request appliquée (npm run db:migrate) et données de départ (npm run db:seed).
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

type Bookings = typeof import("@/server/bookings");
type Read = typeof import("@/server/bookings-read");
type Db = (typeof import("@/lib/db"))["db"];

const enabled = Boolean(process.env.DATABASE_URL);
const TAG = `t${randomUUID().slice(0, 8)}`;
const phoneBase = randomInt(10_000_000, 80_000_000);
let phoneSeq = 0;

let db: Db;
let B: Bookings;
let R: Read;
let collectifId: string;
let year: number;
let counterBefore: number | null = null;
/** Vrai une fois la préparation réussie : sans elle, aucun nettoyage (rien n'a été créé). */
let ready = false;
const sessionIds: string[] = [];
const zoneIds: string[] = [];
const authUserIds: string[] = [];

const nextPhone = () => `05${String(phoneBase + phoneSeq++).padStart(8, "0")}`;
const ctx = (): { ip: string | null; profileId: string | null } => ({ ip: null, profileId: null });

function input(kind: string, extra: Record<string, unknown> = {}) {
  const n = phoneSeq;
  return {
    kind,
    participantName: "Élève Test",
    participantAge: 10,
    contactName: "Client Test",
    contactPhone: nextPhone(),
    contactEmail: `${TAG}-${n}@example.com`,
    consentContact: true,
    website: "",
    startedAt: Date.now() - 10_000,
    ...extra,
  };
}

async function createSession(opts: { capacity: number; startsInDays?: number; status?: "SCHEDULED" | "CANCELLED" }) {
  const startsAt = new Date(Date.now() + (opts.startsInDays ?? 7) * 86_400_000);
  const zone = await db.zone.findUniqueOrThrow({ where: { slug: "cocody" }, select: { id: true } });
  const s = await db.courseSession.create({
    data: {
      courseTypeId: collectifId,
      zoneId: zone.id,
      location: `Campus TEST ${TAG}`,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 2 * 3_600_000),
      capacity: opts.capacity,
      status: opts.status ?? "SCHEDULED",
    },
    select: { id: true },
  });
  sessionIds.push(s.id);
  return s.id;
}

const seats = async (id: string) => (await db.courseSession.findUniqueOrThrow({ where: { id }, select: { bookedCount: true } })).bookedCount;
const bookingByRef = (reference: string) => db.booking.findUniqueOrThrow({ where: { reference } });

async function book(kind: string, extra: Record<string, unknown> = {}, c = ctx()) {
  return B.submitBookingRequest(input(kind, extra), c);
}

/** Compte Supabase de test (auth.users → profil créé par le déclencheur). null si impossible sur cette base. */
async function createAuthUser(email: string, confirmed: boolean): Promise<string | null> {
  const id = randomUUID();
  try {
    await db.$executeRaw`INSERT INTO auth.users ("id", "email", "email_confirmed_at") VALUES (${id}::uuid, ${email}, ${confirmed ? new Date() : null})`;
    authUserIds.push(id);
    await db.profile.upsert({ where: { id }, update: {}, create: { id, email } });
    return id;
  } catch (e) {
    console.warn("[test] compte de test impossible à créer :", e instanceof Error ? e.message : e);
    return null;
  }
}

describe("réservations en base", { skip: !enabled && "DATABASE_URL absent" }, () => {
  before(async () => {
    ({ db } = await import("@/lib/db"));
    B = await import("@/server/bookings");
    R = await import("@/server/bookings-read");
    const col = await db.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'contactEmail'`;
    if (!col[0]?.n) throw new Error("Migration 20261127000000_booking_request non appliquée : lancer npm run db:migrate.");
    collectifId = (await db.courseType.findUniqueOrThrow({ where: { slug: "collectif" }, select: { id: true } })).id;
    year = (await import("@/lib/dates")).abidjanYear();
    const c = await db.referenceCounter.findUnique({ where: { prefix_year: { prefix: "RS", year } } });
    counterBefore = c?.value ?? null;
    ready = true;
  });

  after(async () => {
    if (!db) return;
    if (!ready) return db.$disconnect();
    const bookings = await db.booking.findMany({
      where: { OR: [{ sessionId: { in: sessionIds } }, { contactEmail: { startsWith: `${TAG}-` } }] },
      select: { id: true },
    });
    const ids = bookings.map((b) => b.id);
    if (ids.length) await db.$executeRaw`DELETE FROM "notifications" WHERE "meta"->>'id' = ANY(${ids})`;
    await db.booking.deleteMany({ where: { id: { in: ids } } });
    await db.courseSession.deleteMany({ where: { id: { in: sessionIds } } });
    await db.zone.deleteMany({ where: { id: { in: zoneIds } } });
    if (authUserIds.length) {
      await db.profile.deleteMany({ where: { id: { in: authUserIds } } });
      await db.$executeRaw`DELETE FROM auth.users WHERE "id" = ANY(${authUserIds}::uuid[])`;
    }
    // Compteur de références remis dans son état d'origine (base sans vraies réservations pendant le test).
    if (counterBefore === null) await db.referenceCounter.deleteMany({ where: { prefix: "RS", year } });
    else await db.referenceCounter.update({ where: { prefix_year: { prefix: "RS", year } }, data: { value: counterBefore } });
    const left = await db.booking.count({ where: { contactEmail: { startsWith: `${TAG}-` } } });
    assert.equal(left, 0, "données de test restantes");
    await db.$disconnect();
  });

  test("30 clics simultanés sur un créneau de 5 places → exactement 5 réservations, jamais plus", async () => {
    const sessionId = await createSession({ capacity: 5 });
    const results = await Promise.all(Array.from({ length: 30 }, () => book("collectif", { sessionId })));
    const ok = results.filter((r) => r.ok);
    assert.equal(ok.length, 5);
    for (const r of results) if (!r.ok) assert.equal(r.code, "FULL", JSON.stringify(r));
    assert.equal(await seats(sessionId), 5);
    const rows = await db.booking.findMany({ where: { sessionId }, select: { status: true, holdExpiresAt: true, reference: true } });
    assert.equal(rows.length, 5);
    assert.equal(new Set(rows.map((r) => r.reference)).size, 5);
    for (const r of rows) {
      assert.equal(r.status, "PENDING_PAYMENT");
      assert.ok(r.holdExpiresAt && r.holdExpiresAt > new Date());
    }
    const listed = (await R.getUpcomingGroupSessions({ limit: 500 })).find((s) => s.id === sessionId);
    assert.equal(listed?.seatsLeft, 0);
  });

  test("créneaux publics : places restantes, aucun champ interne, ni passés ni annulés", async () => {
    const open = await createSession({ capacity: 8 });
    const past = await createSession({ capacity: 8, startsInDays: -1 });
    const cancelled = await createSession({ capacity: 8, status: "CANCELLED" });
    await book("collectif", { sessionId: open });
    const list = await R.getUpcomingGroupSessions({ limit: 500 });
    const s = list.find((x) => x.id === open);
    assert.ok(s);
    assert.deepEqual(Object.keys(s).sort(), ["capacity", "endsAt", "id", "levelName", "location", "seatsLeft", "startsAt", "zoneName", "zoneSlug"]);
    assert.equal(s.seatsLeft, 7);
    assert.equal(s.zoneSlug, "cocody");
    assert.ok(!list.some((x) => x.id === past || x.id === cancelled));
  });

  test("créneau passé, annulé ou inconnu → UNAVAILABLE ; plein → FULL ; même téléphone deux fois → DUPLICATE", async () => {
    const past = await createSession({ capacity: 3, startsInDays: -1 });
    const cancelled = await createSession({ capacity: 3, status: "CANCELLED" });
    for (const sessionId of [past, cancelled, "cmzzzzzzzzzzzzzzzzzzzzzzz"]) {
      const r = await book("collectif", { sessionId });
      assert.equal(r.ok, false);
      if (!r.ok) {
        assert.equal(r.code, "UNAVAILABLE");
        assert.ok(r.errors?.sessionId);
      }
    }
    assert.equal(await seats(past), 0);

    const small = await createSession({ capacity: 2 });
    const first = input("collectif", { sessionId: small });
    assert.equal((await B.submitBookingRequest(first, ctx())).ok, true);
    const again = await B.submitBookingRequest({ ...first, contactEmail: `${TAG}-dup@example.com` }, ctx());
    assert.equal(again.ok, false);
    if (!again.ok) assert.equal(again.code, "DUPLICATE");
    assert.equal((await book("collectif", { sessionId: small })).ok, true);
    const full = await book("collectif", { sessionId: small });
    assert.equal(full.ok, false);
    if (!full.ok) assert.equal(full.code, "FULL");
    assert.equal(await seats(small), 2);
  });

  test("place bloquée échue : libérée une seule fois (idempotent), puis reprise possible", async () => {
    const sessionId = await createSession({ capacity: 1 });
    const a = await book("collectif", { sessionId });
    assert.ok(a.ok);
    const blocked = await book("collectif", { sessionId });
    assert.equal(blocked.ok, false);
    await db.booking.update({ where: { reference: a.reference }, data: { holdExpiresAt: new Date(Date.now() - 60_000) } });
    await Promise.all([B.releaseExpiredHolds(), B.releaseExpiredHolds(), B.releaseExpiredHolds()]);
    await B.releaseExpiredHolds();
    assert.equal((await bookingByRef(a.reference)).status, "EXPIRED");
    assert.equal(await seats(sessionId), 0);
    const b = await book("collectif", { sessionId });
    assert.ok(b.ok);
    assert.equal(await seats(sessionId), 1);
  });

  test("confirmation et échec de paiement idempotents ; la place n'est rendue qu'une fois", async () => {
    const sessionId = await createSession({ capacity: 3 });
    const a = await book("collectif", { sessionId });
    const b = await book("collectif", { sessionId });
    assert.ok(a.ok && b.ok);
    const idA = (await bookingByRef(a.reference)).id;
    const idB = (await bookingByRef(b.reference)).id;

    const c1 = await B.confirmBookingPayment(idA);
    const c2 = await B.confirmBookingPayment(idA);
    assert.ok(c1.ok && c1.changed && c1.notificationIds.length === 2);
    assert.ok(c2.ok && !c2.changed && c2.notificationIds.length === 0);
    const confirmed = await bookingByRef(a.reference);
    assert.equal(confirmed.status, "CONFIRMED");
    assert.equal(confirmed.holdExpiresAt, null);
    assert.equal(await seats(sessionId), 2);

    const [f1, f2] = await Promise.all([B.failBookingPayment(idB), B.failBookingPayment(idB)]);
    assert.equal([f1, f2].filter((f) => f.ok && f.changed).length, 1);
    assert.equal((await bookingByRef(b.reference)).status, "CANCELLED");
    assert.equal(await seats(sessionId), 1);
    const late = await B.confirmBookingPayment(idB);
    assert.ok(!late.ok && late.code === "CANCELLED");

    // Un échec reçu après la confirmation ne défait rien.
    const f3 = await B.failBookingPayment(idA);
    assert.ok(f3.ok && !f3.changed && f3.status === "CONFIRMED");
    assert.equal(await seats(sessionId), 1);

    // Annulation par l'entreprise : une seule place rendue.
    await Promise.all([B.cancelBooking(idA), B.cancelBooking(idA)]);
    assert.equal(await seats(sessionId), 0);
    assert.equal((await B.confirmBookingPayment("inconnu")).ok, false);
  });

  test("paiement reçu après expiration : confirmé seulement si une place est encore libre", async () => {
    const sessionId = await createSession({ capacity: 1 });
    const a = await book("collectif", { sessionId });
    assert.ok(a.ok);
    const idA = (await bookingByRef(a.reference)).id;
    await db.booking.update({ where: { id: idA }, data: { holdExpiresAt: new Date(Date.now() - 60_000) } });
    await B.releaseExpiredHolds();
    const b = await book("collectif", { sessionId });
    assert.ok(b.ok);
    const refused = await B.confirmBookingPayment(idA);
    assert.ok(!refused.ok && refused.code === "FULL");
    assert.equal((await bookingByRef(a.reference)).status, "EXPIRED");
    assert.equal(await seats(sessionId), 1);

    await B.failBookingPayment((await bookingByRef(b.reference)).id);
    assert.equal(await seats(sessionId), 0);
    const accepted = await B.confirmBookingPayment(idA);
    assert.ok(accepted.ok && accepted.changed);
    assert.equal(await seats(sessionId), 1);
  });

  test("hors groupe : commune non desservie ou inconnue refusée, domicile sans adresse refusé, pas de place", async () => {
    const zone = await db.zone.create({ data: { slug: `test-${TAG}`, name: "Commune test", isServed: false }, select: { id: true } });
    zoneIds.push(zone.id);
    for (const zoneSlug of [`test-${TAG}`, "commune-inconnue"]) {
      const r = await book("individuel", { zoneSlug });
      assert.ok(!r.ok && r.code === "ZONE" && r.errors?.zoneSlug);
    }
    const noAddress = await book("domicile", { zoneSlug: "cocody" });
    assert.ok(!noAddress.ok && noAddress.code === "VALIDATION" && noAddress.errors?.address);

    const ok = await book("domicile", { zoneSlug: "cocody", address: "Riviera 3, près de la pharmacie", preferredDate: undefined });
    assert.ok(ok.ok);
    assert.equal(ok.holdExpiresAt, null);
    const row = await bookingByRef(ok.reference);
    assert.equal(row.sessionId, null);
    assert.equal(row.holdExpiresAt, null);
    assert.equal(row.address, "Riviera 3, près de la pharmacie");
    assert.equal(row.consentContact, true);
    const notifs = await db.notification.findMany({ where: { meta: { path: ["id"], equals: row.id } }, select: { status: true, meta: true } });
    assert.equal(notifs.length, 2);
    assert.ok(notifs.every((n) => n.status === "PENDING"));
  });

  test("prix, statut, place et profil injectés par le navigateur sont ignorés", async () => {
    const sessionId = await createSession({ capacity: 2 });
    const r = await book("collectif", {
      sessionId,
      status: "CONFIRMED",
      price: 1,
      totalAmount: 1,
      holdExpiresAt: "2099-01-01T00:00:00Z",
      bookedCount: 0,
      profileId: randomUUID(),
      ipHash: "0".repeat(64),
    });
    assert.ok(r.ok);
    const row = await bookingByRef(r.reference);
    assert.equal(row.status, "PENDING_PAYMENT");
    assert.equal(row.profileId, null);
    assert.equal(row.ipHash, null);
    assert.ok(row.holdExpiresAt && row.holdExpiresAt.getTime() < Date.now() + 8 * 86_400_000);
    assert.equal(await seats(sessionId), 1);
    assert.doesNotMatch(r.summary.text, /FCFA/);
  });

  test("anti-spam : 3 demandes par IP en 10 min", async () => {
    const ip = `203.0.113.${randomInt(1, 250)}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await book("individuel", { zoneSlug: "cocody" }, { ip, profileId: null }));
    assert.deepEqual(results.map((r) => r.ok), [true, true, true, false]);
    const last = results[3];
    assert.ok(last && !last.ok && last.code === "RATE_LIMIT");
  });

  test("espace client : chacun ne lit que ses réservations ; rattachement par email confirmé seulement", async (t) => {
    const emailA = `${TAG}-owner@example.com`;
    const userA = await createAuthUser(emailA, true);
    const userB = await createAuthUser(`${TAG}-other@example.com`, true);
    const userC = await createAuthUser(`${TAG}-unconfirmed@example.com`, false);
    if (!userA || !userB || !userC) return t.skip("comptes de test impossibles à créer sur cette base");

    const own = await book("individuel", { zoneSlug: "cocody" }, { ip: null, profileId: userA });
    assert.ok(own.ok);
    const listA = await R.listProfileBookings({ id: userA });
    assert.deepEqual(listA.map((b) => b.reference), [own.reference]);
    const item = listA[0]!;
    for (const k of ["ipHash", "profileId", "id", "orderId", "contactPhone", "consentContact"]) assert.equal(k in item, false, k);
    assert.equal(item.statusLabel, "En attente de confirmation");

    assert.equal(await R.getProfileBooking({ id: userB }, own.reference), null);
    assert.deepEqual(await R.listProfileBookings({ id: userB }), []);
    assert.ok(await R.getProfileBooking({ id: userA }, own.reference));
    assert.equal(await R.getProfileBooking({ id: userA }, "n'importe quoi"), null);

    // Réservation sans compte avec l'email de A → rattachée à A ; jamais à un compte non confirmé.
    const guest = await book("individuel", { zoneSlug: "cocody", contactEmail: emailA });
    assert.ok(guest.ok);
    const guestUnconfirmed = await book("individuel", { zoneSlug: "cocody", contactEmail: `${TAG}-unconfirmed@example.com` });
    assert.ok(guestUnconfirmed.ok);
    assert.equal(await R.attachGuestBookingsToProfile({ id: userC }), 0);
    assert.equal(await R.attachGuestBookingsToProfile({ id: userA }), 1);
    assert.equal((await R.listProfileBookings({ id: userA })).length, 2);
    assert.equal((await bookingByRef(guestUnconfirmed.reference)).profileId, null);
  });
});
