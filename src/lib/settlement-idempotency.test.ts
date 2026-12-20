import { describe, expect, it } from "vitest";
import { matchesSettlementRequest } from "@/lib/settlement-idempotency";

const request = {
  fromParticipantId: "debtor",
  toParticipantId: "creditor",
  amountPaise: 2500,
  idempotencyKey: "9d9aebf4-488c-4c72-9759-10975d0b1814",
};

const existing = {
  tripId: "trip-a",
  fromParticipantId: request.fromParticipantId,
  toParticipantId: request.toParticipantId,
  amountPaise: request.amountPaise,
};

describe("settlement idempotency", () => {
  it("accepts only a retry with the same trip, participants, and amount", () => {
    expect(matchesSettlementRequest(existing, "trip-a", request)).toBe(true);
    expect(matchesSettlementRequest(existing, "trip-b", request)).toBe(false);
    expect(
      matchesSettlementRequest(existing, "trip-a", {
        ...request,
        toParticipantId: "different-creditor",
      }),
    ).toBe(false);
    expect(
      matchesSettlementRequest(existing, "trip-a", {
        ...request,
        amountPaise: request.amountPaise + 1,
      }),
    ).toBe(false);
  });
});
