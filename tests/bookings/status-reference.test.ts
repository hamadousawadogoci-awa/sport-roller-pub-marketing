// Statuts, durée de blocage et références des réservations (modules purs). Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bookingHoldMinutes,
  bookingStatusLabels,
  bookingStatuses,
  DEFAULT_BOOKING_HOLD_MINUTES,
  holdExpiry,
  holdsSeat,
  isBookingStatus,
  isFinalBookingStatus,
} from "@/lib/bookings/status";
import { formatBookingReference, isBookingReference, parseBookingReferenceParam } from "@/lib/bookings/reference";

test("libellés français pour chaque statut ; places occupées en attente et confirmées seulement", () => {
  for (const s of bookingStatuses) assert.ok(bookingStatusLabels[s]);
  assert.equal(holdsSeat("PENDING_PAYMENT"), true);
  assert.equal(holdsSeat("CONFIRMED"), true);
  assert.equal(holdsSeat("EXPIRED"), false);
  assert.equal(holdsSeat("CANCELLED"), false);
  assert.equal(isFinalBookingStatus("EXPIRED"), true);
  assert.equal(isBookingStatus("PAID"), false);
});

test("durée de blocage : 1440 min par défaut, bornée à 5..10080", () => {
  assert.equal(bookingHoldMinutes({}), DEFAULT_BOOKING_HOLD_MINUTES);
  assert.equal(bookingHoldMinutes({ BOOKING_HOLD_MINUTES: "15" }), 15);
  assert.equal(bookingHoldMinutes({ BOOKING_HOLD_MINUTES: "1" }), 5);
  assert.equal(bookingHoldMinutes({ BOOKING_HOLD_MINUTES: "999999" }), 10080);
  assert.equal(bookingHoldMinutes({ BOOKING_HOLD_MINUTES: "-3" }), DEFAULT_BOOKING_HOLD_MINUTES);
  assert.equal(bookingHoldMinutes({ BOOKING_HOLD_MINUTES: "abc" }), DEFAULT_BOOKING_HOLD_MINUTES);
  const now = new Date("2026-12-01T10:00:00Z");
  assert.equal(holdExpiry(now, 15).toISOString(), "2026-12-01T10:15:00.000Z");
});

test("références RS-AAAA-NNNN", () => {
  assert.equal(formatBookingReference(2026, 1), "RS-2026-0001");
  assert.equal(formatBookingReference(2026, 12345), "RS-2026-12345");
  assert.equal(isBookingReference("RS-2026-0001"), true);
  assert.equal(isBookingReference("DV-2026-0001"), false);
  assert.equal(isBookingReference("RS-2026-1"), false);
  assert.equal(parseBookingReferenceParam("RS-2026-0042"), "RS-2026-0042");
  assert.equal(parseBookingReferenceParam("%E0"), null);
  assert.equal(parseBookingReferenceParam("RS-2026-0042%27"), null);
});
