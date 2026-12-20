import { randomBytes, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { writeExpense } from "@/lib/expense-write";
import { getTripFinancialSnapshot } from "@/lib/financial-server";

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const databaseConfigured = Boolean(databaseUrl);
const firstClient = databaseUrl
  ? new PrismaClient({ datasources: { db: { url: databaseUrl } } })
  : null;

afterAll(async () => {
  await firstClient?.$disconnect();
});

describe.skipIf(!databaseConfigured)("MySQL persistence", () => {
  it("persists trip, expense edits, repayments and deletions across client connections", async () => {
    if (!firstClient) throw new Error("TEST_DATABASE_URL or DATABASE_URL must be configured.");
    if (!databaseUrl) throw new Error("TEST_DATABASE_URL or DATABASE_URL must be configured.");
    const secondClient = new PrismaClient({
      datasources: { db: { url: databaseUrl } },
    });
    const id = randomUUID();
    let tripId: string | null = null;
    try {
      const trip = await firstClient.trip.create({
        data: {
          name: "Persistence check",
          destination: "Test destination",
          accessTokenHash: randomBytes(32).toString("hex"),
          participants: { create: [{ name: "Payer" }, { name: "Friend" }] },
        },
        include: { participants: true },
      });
      tripId = trip.id;
      const [payer, friend] = trip.participants;
      const draft = {
        title: `Persistent expense ${id}`,
        amountPaise: 1001,
        category: "Other" as const,
        expenseDate: "2026-12-20",
        paidById: payer.id,
        splitType: "EQUAL" as const,
        participantIds: [payer.id, friend.id],
      };

      const created = await firstClient.$transaction((transaction) =>
        writeExpense(transaction, trip.id, draft),
      );
      const reloaded = await secondClient.expense.findUnique({
        where: { id: created.id },
        include: { shares: true },
      });
      expect(reloaded?.amountPaise).toBe(1001);
      expect(reloaded?.shares.map((share) => share.amountPaise).sort((a, b) => a - b)).toEqual([
        500,
        501,
      ]);

      await firstClient.$transaction((transaction) =>
        writeExpense(
          transaction,
          trip.id,
          { ...draft, title: "Edited expense", amountPaise: 1200 },
          created.id,
        ),
      );
      const afterEdit = await getTripFinancialSnapshot(secondClient, trip.id);
      expect(afterEdit.totalSpendPaise).toBe(1200);
      expect(afterEdit.balances.find(({ participantId }) => participantId === payer.id)?.netPaise).toBe(
        600,
      );
      expect(afterEdit.balances.find(({ participantId }) => participantId === friend.id)?.netPaise).toBe(
        -600,
      );

      await firstClient.settlement.create({
        data: {
          tripId: trip.id,
          fromParticipantId: friend.id,
          toParticipantId: payer.id,
          amountPaise: 200,
          idempotencyKey: randomUUID(),
        },
      });
      const afterPayment = await getTripFinancialSnapshot(secondClient, trip.id);
      expect(afterPayment.balances.find(({ participantId }) => participantId === payer.id)?.netPaise).toBe(
        400,
      );
      expect(afterPayment.balances.find(({ participantId }) => participantId === friend.id)?.netPaise).toBe(
        -400,
      );

      await firstClient.expense.delete({ where: { id: created.id } });
      const afterDelete = await getTripFinancialSnapshot(secondClient, trip.id);
      expect(afterDelete.totalSpendPaise).toBe(0);
      expect(
        afterDelete.balances.find(({ participantId }) => participantId === payer.id)?.netPaise,
      ).toBe(-200);
      expect(
        afterDelete.balances.find(({ participantId }) => participantId === friend.id)?.netPaise,
      ).toBe(200);
    } finally {
      const cleanupTripId = tripId;
      if (cleanupTripId) {
        await firstClient.$transaction(async (transaction) => {
          await transaction.settlement.deleteMany({ where: { tripId: cleanupTripId } });
          await transaction.expense.deleteMany({ where: { tripId: cleanupTripId } });
          await transaction.trip.deleteMany({ where: { id: cleanupTripId } });
        });
      }
      await secondClient.$disconnect();
    }
  });
});
