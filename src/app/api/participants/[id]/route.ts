import { NextRequest, NextResponse } from "next/server";
import { ApiError, authorizeTripFromRequest, errorResponse } from "@/lib/api-server";
import { getPrisma } from "@/lib/db";
import { formatValidationError, participantUpdateSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

async function findAuthorizedParticipant(id: string, request: NextRequest) {
  const prisma = getPrisma();
  const participant = await prisma.participant.findUnique({ where: { id } });
  if (!participant) throw new ApiError("Participant not found.", 404, "NOT_FOUND");
  await authorizeTripFromRequest(participant.tripId, request);
  return participant;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const current = await findAuthorizedParticipant(id, request);
    const parsed = participantUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(formatValidationError(parsed.error), 400, "VALIDATION_ERROR");
    }
    const prisma = getPrisma();
    if (parsed.data.name) {
      const duplicate = await prisma.participant.findFirst({
        where: {
          tripId: current.tripId,
          id: { not: id },
          name: { equals: parsed.data.name },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ApiError("A participant with that name already exists.", 409, "DUPLICATE_PARTICIPANT");
      }
    }
    const participant = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.participant.update({
        where: { id },
        data: {
          name: parsed.data.name,
          upiId: parsed.data.upiId === "" ? null : parsed.data.upiId,
        },
      });
      await transaction.auditLog.create({
        data: {
          tripId: current.tripId,
          action: "updated",
          entityType: "participant",
          entityId: id,
          details: parsed.data,
        },
      });
      return updated;
    });
    return NextResponse.json({ participant });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const participant = await findAuthorizedParticipant(id, request);
    const prisma = getPrisma();
    const [tripParticipantCount, paidExpenses, shares, assignments, sent, received] = await Promise.all([
      prisma.participant.count({ where: { tripId: participant.tripId } }),
      prisma.expense.count({ where: { paidById: id } }),
      prisma.expenseShare.count({ where: { participantId: id } }),
      prisma.billItemParticipant.count({ where: { participantId: id } }),
      prisma.settlement.count({ where: { fromParticipantId: id } }),
      prisma.settlement.count({ where: { toParticipantId: id } }),
    ]);
    if (tripParticipantCount <= 1) {
      throw new ApiError(
        "A trip must keep at least one participant. Add another participant before removing this one.",
        409,
        "LAST_PARTICIPANT",
      );
    }
    if (paidExpenses + shares + assignments + sent + received > 0) {
      throw new ApiError(
        "This participant has financial history and cannot be removed.",
        409,
        "PARTICIPANT_HAS_HISTORY",
      );
    }
    await prisma.$transaction(async (transaction) => {
      await transaction.auditLog.create({
        data: {
          tripId: participant.tripId,
          action: "deleted",
          entityType: "participant",
          entityId: id,
          details: { name: participant.name },
        },
      });
      await transaction.participant.delete({ where: { id } });
    });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
