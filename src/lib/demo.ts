import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { allocateEqually } from "@/lib/calculations/money";

export const DEMO_TRIP_ID = "demo-arunachal";
export const DEMO_ACCESS_TOKEN = "public-arunachal-demo";

export function hashAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createArunachalDemo(
  transaction: Prisma.TransactionClient,
): Promise<void> {
  await transaction.auditLog.deleteMany({ where: { tripId: DEMO_TRIP_ID } });
  await transaction.settlement.deleteMany({ where: { tripId: DEMO_TRIP_ID } });
  await transaction.expense.deleteMany({ where: { tripId: DEMO_TRIP_ID } });
  await transaction.trip.deleteMany({ where: { id: DEMO_TRIP_ID, isDemo: true } });
  const trip = await transaction.trip.create({
    data: {
      id: DEMO_TRIP_ID,
      name: "Arunachal Pradesh Adventure",
      destination: "Arunachal Pradesh, India",
      startDate: new Date("2026-03-12T00:00:00.000Z"),
      endDate: new Date("2026-03-17T00:00:00.000Z"),
      currency: "INR",
      isDemo: true,
      accessTokenHash: hashAccessToken(DEMO_ACCESS_TOKEN),
      participants: {
        create: [
          { id: "demo-aarav", name: "Aarav" },
          { id: "demo-bhavya", name: "Bhavya" },
          { id: "demo-charan", name: "Charan" },
          { id: "demo-diya", name: "Diya" },
        ],
      },
    },
    include: { participants: true },
  });

  const participant = Object.fromEntries(
    trip.participants.map((person) => [person.name, person.id]),
  ) as Record<string, string>;

  await transaction.expense.create({
    data: {
      tripId: trip.id,
      paidById: participant.Aarav,
      title: "Tawang Roadside Momos",
      amountPaise: 40_000,
      category: "Food",
      expenseDate: new Date("2026-03-12T12:15:00.000Z"),
      splitType: "EQUAL",
      shares: {
        create: allocateEqually(40_000, trip.participants.map((person) => person.id)),
      },
    },
  });

  await transaction.expense.create({
    data: {
      tripId: trip.id,
      paidById: participant.Bhavya,
      title: "Shared Sumo Cab",
      amountPaise: 90_000,
      category: "Transport",
      expenseDate: new Date("2026-03-13T08:30:00.000Z"),
      splitType: "SELECTED",
      shares: {
        create: allocateEqually(90_000, [
          participant.Bhavya,
          participant.Charan,
          participant.Diya,
        ]),
      },
    },
  });

  await transaction.expense.create({
    data: {
      tripId: trip.id,
      paidById: participant.Charan,
      title: "Bomdila Restaurant",
      amountPaise: 111_000,
      category: "Food",
      expenseDate: new Date("2026-03-14T19:45:00.000Z"),
      splitType: "ITEMIZED",
      shares: {
        create: [
          { participantId: participant.Aarav, amountPaise: 21_200 },
          { participantId: participant.Bhavya, amountPaise: 21_200 },
          { participantId: participant.Charan, amountPaise: 21_200 },
          { participantId: participant.Diya, amountPaise: 47_400 },
        ],
      },
      billItems: {
        create: [
          {
            name: "Thukpa",
            quantity: 1,
            unitPricePaise: 60_000,
            gstBasisPoints: 500,
            subtotalPaise: 60_000,
            gstPaise: 3_000,
            totalPaise: 63_000,
            participants: {
              create: [
                { participantId: participant.Aarav },
                { participantId: participant.Bhavya },
                { participantId: participant.Charan },
              ],
            },
          },
          {
            name: "Special Platter",
            quantity: 1,
            unitPricePaise: 40_000,
            gstBasisPoints: 1800,
            subtotalPaise: 40_000,
            gstPaise: 7_200,
            totalPaise: 47_200,
            participants: {
              create: [{ participantId: participant.Diya }],
            },
          },
          {
            name: "Bottled Water",
            quantity: 1,
            unitPricePaise: 800,
            gstBasisPoints: 0,
            subtotalPaise: 800,
            gstPaise: 0,
            totalPaise: 800,
            participants: {
              create: trip.participants.map((person) => ({
                participantId: person.id,
              })),
            },
          },
        ],
      },
    },
  });
}
