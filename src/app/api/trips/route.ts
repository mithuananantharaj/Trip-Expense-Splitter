import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ApiError, errorResponse, parseAccessList } from "@/lib/api-server";
import { hashAccessToken } from "@/lib/demo";
import { getPrisma } from "@/lib/db";
import { formatValidationError, tripCreateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const prisma = getPrisma();
    const accessList = parseAccessList(request);
    const authorizedIds: string[] = [];

    for (const [id, token] of Object.entries(accessList)) {
      const trip = await prisma.trip.findFirst({
        where: { id, isDemo: false, accessTokenHash: hashAccessToken(token) },
        select: { id: true },
      });
      if (trip) authorizedIds.push(trip.id);
    }

    const trips = await prisma.trip.findMany({
      where: {
        OR: [{ isDemo: true }, { id: { in: authorizedIds } }],
      },
      include: {
        participants: { orderBy: { createdAt: "asc" } },
        _count: { select: { expenses: true } },
        expenses: { select: { amountPaise: true } },
      },
      orderBy: [{ isDemo: "desc" }, { updatedAt: "desc" }],
    });

    return NextResponse.json({
      trips: trips.map((trip) => {
        const { accessTokenHash, expenses, ...safeTrip } = trip;
        void accessTokenHash;
        return {
          ...safeTrip,
          totalSpendPaise: expenses.reduce((sum, expense) => sum + expense.amountPaise, 0),
        };
      }),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = tripCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(formatValidationError(parsed.error), 400, "VALIDATION_ERROR");
    }
    const { name, destination, startDate, endDate, participants } = parsed.data;
    if (startDate && endDate && endDate < startDate) {
      throw new ApiError("End date must be on or after the start date.", 400, "INVALID_DATES");
    }
    const uniqueNames = new Set(participants.map((participant) => participant.toLocaleLowerCase()));
    if (uniqueNames.size !== participants.length) {
      throw new ApiError("Participant names must be unique within a trip.", 400, "DUPLICATE_PARTICIPANT");
    }

    const prisma = getPrisma();
    const accessToken = randomBytes(32).toString("base64url");
    const trip = await prisma.$transaction(async (transaction) => {
      const created = await transaction.trip.create({
        data: {
          name,
          destination,
          startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`) : null,
          endDate: endDate ? new Date(`${endDate}T00:00:00.000Z`) : null,
          accessTokenHash: hashAccessToken(accessToken),
          participants: { create: participants.map((participantName) => ({ name: participantName })) },
        },
        include: { participants: { orderBy: { createdAt: "asc" } } },
      });
      await transaction.auditLog.create({
        data: {
          tripId: created.id,
          action: "created",
          entityType: "trip",
          entityId: created.id,
          details: { name, destination },
        },
      });
      return created;
    });

    return NextResponse.json({ trip, accessToken }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
