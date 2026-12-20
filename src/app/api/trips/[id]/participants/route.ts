import { NextRequest, NextResponse } from "next/server";
import { ApiError, authorizeTripFromRequest, errorResponse } from "@/lib/api-server";
import { getPrisma } from "@/lib/db";
import { formatValidationError, participantCreateSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };


export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id: tripId } = await context.params;
    await authorizeTripFromRequest(tripId, request);
    const parsed = participantCreateSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(formatValidationError(parsed.error), 400, "VALIDATION_ERROR");
    }
    const prisma = getPrisma();
    const existing = await prisma.participant.findFirst({
      where: { tripId, name: { equals: parsed.data.name } },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError("A participant with that name already exists.", 409, "DUPLICATE_PARTICIPANT");
    }

    const participant = await prisma.$transaction(async (transaction) => {
      const created = await transaction.participant.create({
        data: {
          tripId,
          name: parsed.data.name,
          upiId: parsed.data.upiId || null,
        },
      });
      await transaction.auditLog.create({
        data: {
          tripId,
          action: "created",
          entityType: "participant",
          entityId: created.id,
          details: { name: created.name },
        },
      });
      return created;
    });
    return NextResponse.json({ participant }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
