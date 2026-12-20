import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";

const prisma = new PrismaClient();
const demoTripId = "demo-arunachal";
const accessToken = "public-arunachal-demo";
const accessTokenHash = createHash("sha256").update(accessToken).digest("hex");

try {
  await prisma.$transaction(async (transaction) => {
    await transaction.auditLog.deleteMany({ where: { tripId: demoTripId } });
    await transaction.settlement.deleteMany({ where: { tripId: demoTripId } });
    await transaction.expense.deleteMany({ where: { tripId: demoTripId } });
    await transaction.trip.deleteMany({ where: { id: demoTripId, isDemo: true } });
    const trip = await transaction.trip.create({
      data: {
        id: demoTripId,
        name: "Arunachal Pradesh Adventure",
        destination: "Arunachal Pradesh, India",
        startDate: new Date("2026-03-12T00:00:00.000Z"),
        endDate: new Date("2026-03-17T00:00:00.000Z"),
        currency: "INR",
        isDemo: true,
        accessTokenHash,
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
    );
    const evenShares = (amountPaise, ids) => {
      const base = Math.floor(amountPaise / ids.length);
      const remainder = amountPaise % ids.length;
      return ids.map((participantId, index) => ({
        participantId,
        amountPaise: base + (index < remainder ? 1 : 0),
      }));
    };

    await transaction.expense.create({
      data: {
        tripId: trip.id,
        paidById: participant.Aarav,
        title: "Tawang Roadside Momos",
        amountPaise: 40000,
        category: "Food",
        expenseDate: new Date("2026-03-12T12:15:00.000Z"),
        splitType: "EQUAL",
        shares: { create: evenShares(40000, trip.participants.map((person) => person.id)) },
      },
    });
    await transaction.expense.create({
      data: {
        tripId: trip.id,
        paidById: participant.Bhavya,
        title: "Shared Sumo Cab",
        amountPaise: 90000,
        category: "Transport",
        expenseDate: new Date("2026-03-13T08:30:00.000Z"),
        splitType: "SELECTED",
        shares: {
          create: evenShares(90000, [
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
        amountPaise: 111000,
        category: "Food",
        expenseDate: new Date("2026-03-14T19:45:00.000Z"),
        splitType: "ITEMIZED",
        shares: {
          create: [
            { participantId: participant.Aarav, amountPaise: 21200 },
            { participantId: participant.Bhavya, amountPaise: 21200 },
            { participantId: participant.Charan, amountPaise: 21200 },
            { participantId: participant.Diya, amountPaise: 47400 },
          ],
        },
        billItems: {
          create: [
            {
              name: "Thukpa",
              quantity: 1,
              unitPricePaise: 60000,
              gstBasisPoints: 500,
              subtotalPaise: 60000,
              gstPaise: 3000,
              totalPaise: 63000,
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
              unitPricePaise: 40000,
              gstBasisPoints: 1800,
              subtotalPaise: 40000,
              gstPaise: 7200,
              totalPaise: 47200,
              participants: { create: [{ participantId: participant.Diya }] },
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
  });
  console.log("Seeded Arunachal demo trip. Demo-only access token: public-arunachal-demo");
} finally {
  await prisma.$disconnect();
}
