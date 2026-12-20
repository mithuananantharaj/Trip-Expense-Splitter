import { describe, expect, it } from "vitest";
import {
  expenseSchema,
  participantCreateSchema,
  settlementSchema,
  tripCreateSchema,
} from "@/lib/validation";

describe("API validation", () => {
  it("requires a trip name, destination, and at least one person", () => {
    expect(
      tripCreateSchema.safeParse({
        name: "Arunachal",
        destination: "India",
        participants: ["Aarav"],
      }).success,
    ).toBe(true);
    expect(
      tripCreateSchema.safeParse({
        name: "",
        destination: "India",
        participants: [],
      }).success,
    ).toBe(false);
  });

  it("requires participants for a selected split and items for an itemized bill", () => {
    const shared = {
      title: "Shared cab",
      amountPaise: 90000,
      category: "Transport",
      expenseDate: "2026-03-13",
      paidById: "bhavya",
      notes: "",
    };
    expect(
      expenseSchema.safeParse({
        ...shared,
        splitType: "SELECTED",
        participantIds: ["bhavya", "charan"],
      }).success,
    ).toBe(true);
    expect(
      expenseSchema.safeParse({
        ...shared,
        splitType: "SELECTED",
        participantIds: [],
      }).success,
    ).toBe(false);
    expect(
      expenseSchema.safeParse({ ...shared, splitType: "ITEMIZED", items: [] }).success,
    ).toBe(false);
  });

  it("validates optional UPI IDs and idempotent repayment keys", () => {
    expect(participantCreateSchema.safeParse({ name: "Diya", upiId: "diya@bank" }).success).toBe(
      true,
    );
    expect(participantCreateSchema.safeParse({ name: "Diya", upiId: "not-an-upi" }).success).toBe(
      false,
    );
    expect(
      settlementSchema.safeParse({
        fromParticipantId: "diya",
        toParticipantId: "aarav",
        amountPaise: 8800,
        idempotencyKey: "not-a-uuid",
      }).success,
    ).toBe(false);
  });
});
