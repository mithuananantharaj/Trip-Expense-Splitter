import { NextRequest, NextResponse } from "next/server";
import { ApiError, authorizeTripFromRequest, errorResponse } from "@/lib/api-server";
import { getPrisma } from "@/lib/db";
import { formatValidationError, tripUpdateSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };


export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    await authorizeTripFromRequest(id, request);
    const trip = await getPrisma().trip.findUnique({
      where: { id },
      include: {
        participants: { orderBy: { createdAt: "asc" } },
        expenses: {
          include: {
            paidBy: true,
            shares: { include: { participant: true } },
            billItems: { include: { participants: { include: { participant: true } } } },
          },
          orderBy: { expenseDate: "desc" },
        },
      },
    });
    if (!trip) throw new ApiError("Trip not found.", 404, "NOT_FOUND");
    const { accessTokenHash, ...safeTrip } = trip;
    void accessTokenHash;
    return NextResponse.json({ trip: safeTrip });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    await authorizeTripFromRequest(id, request);
    const parsed = tripUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(formatValidationError(parsed.error), 400, "VALIDATION_ERROR");
    }
    const current = await getPrisma().trip.findUnique({ where: { id } });
    if (!current) throw new ApiError("Trip not found.", 404, "NOT_FOUND");
    const update = parsed.data;
    const nextStartDate =
      update.startDate === undefined
        ? current.startDate
        : update.startDate
          ? new Date(`${update.startDate}T00:00:00.000Z`)
          : null;
    const nextEndDate =
      update.endDate === undefined
        ? current.endDate
        : update.endDate
          ? new Date(`${update.endDate}T00:00:00.000Z`)
          : null;
    if (nextStartDate && nextEndDate && nextEndDate < nextStartDate) {
      throw new ApiError("End date must be on or after the start date.", 400, "INVALID_DATES");
    }

    const prisma = getPrisma();
    const trip = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.trip.update({
        where: { id },
        data: {
          name: update.name,
          destination: update.destination,
          startDate: nextStartDate,
          endDate: nextEndDate,
        },
      });
      await transaction.auditLog.create({
        data: {
          tripId: id,
          action: "updated",
          entityType: "trip",
          entityId: id,
          details: update,
        },
      });
      return updated;
    });
    const { accessTokenHash, ...safeTrip } = trip;
    void accessTokenHash;
    return NextResponse.json({ trip: safeTrip });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const authorized = await authorizeTripFromRequest(id, request);
    if (authorized.isDemo) {
      throw new ApiError("The demo trip cannot be deleted. Use Reset Demo to restore it.", 409, "DEMO_PROTECTED");
    }
    const prisma = getPrisma();
    await prisma.$transaction(async (transaction) => {
      await transaction.auditLog.create({
        data: {
          tripId: id,
          action: "deleted",
          entityType: "trip",
          entityId: id,
          details: { deletedAt: new Date().toISOString() },
        },
      });
      await transaction.settlement.deleteMany({ where: { tripId: id } });
      await transaction.expense.deleteMany({ where: { tripId: id } });
      await transaction.trip.delete({ where: { id } });
    });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
