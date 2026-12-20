import { NextRequest, NextResponse } from "next/server";
import { ApiError, authorizeTripFromRequest, errorResponse } from "@/lib/api-server";
import { getPrisma } from "@/lib/db";
import { writeExpense } from "@/lib/expense-write";
import { expenseSchema, formatValidationError } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

async function findAuthorizedExpense(id: string, request: NextRequest) {
  const prisma = getPrisma();
  const expense = await prisma.expense.findUnique({
    where: { id },
    include: { shares: true },
  });
  if (!expense) throw new ApiError("Expense not found.", 404, "NOT_FOUND");
  await authorizeTripFromRequest(expense.tripId, request);
  return expense;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await findAuthorizedExpense(id, request);
    const parsed = expenseSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(formatValidationError(parsed.error), 400, "VALIDATION_ERROR");
    }
    const prisma = getPrisma();
    const expense = await prisma.$transaction(async (transaction) => {
      const updated = await writeExpense(
        transaction,
        existing.tripId,
        parsed.data,
        existing.id,
      );
      await transaction.auditLog.create({
        data: {
          tripId: existing.tripId,
          action: "updated",
          entityType: "expense",
          entityId: existing.id,
          details: {
            before: {
              title: existing.title,
              amountPaise: existing.amountPaise,
              shares: existing.shares.map((share) => ({
                participantId: share.participantId,
                amountPaise: share.amountPaise,
              })),
            },
            after: {
              title: updated.title,
              amountPaise: updated.amountPaise,
              shares: updated.shares.map((share) => ({
                participantId: share.participantId,
                amountPaise: share.amountPaise,
              })),
            },
          },
        },
      });
      return updated;
    });
    return NextResponse.json({ expense });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const expense = await findAuthorizedExpense(id, request);
    const prisma = getPrisma();
    await prisma.$transaction(async (transaction) => {
      await transaction.auditLog.create({
        data: {
          tripId: expense.tripId,
          action: "deleted",
          entityType: "expense",
          entityId: expense.id,
          details: {
            title: expense.title,
            amountPaise: expense.amountPaise,
          },
        },
      });
      await transaction.expense.delete({ where: { id } });
    });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
