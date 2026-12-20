import { NextRequest, NextResponse } from "next/server";
import { ApiError, authorizeTripFromRequest, errorResponse } from "@/lib/api-server";
import { getPrisma } from "@/lib/db";
import { writeExpense } from "@/lib/expense-write";
import { expenseSchema, formatValidationError } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };


export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id: tripId } = await context.params;
    await authorizeTripFromRequest(tripId, request);
    const expenses = await getPrisma().expense.findMany({
      where: { tripId },
      include: {
        paidBy: true,
        shares: { include: { participant: true } },
        billItems: { include: { participants: { include: { participant: true } } } },
      },
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ expenses });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id: tripId } = await context.params;
    await authorizeTripFromRequest(tripId, request);
    const parsed = expenseSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(formatValidationError(parsed.error), 400, "VALIDATION_ERROR");
    }
    const prisma = getPrisma();
    const expense = await prisma.$transaction(async (transaction) => {
      const created = await writeExpense(transaction, tripId, parsed.data);
      await transaction.auditLog.create({
        data: {
          tripId,
          action: "created",
          entityType: "expense",
          entityId: created.id,
          details: {
            title: created.title,
            amountPaise: created.amountPaise,
            splitType: created.splitType,
          },
        },
      });
      return created;
    });
    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
