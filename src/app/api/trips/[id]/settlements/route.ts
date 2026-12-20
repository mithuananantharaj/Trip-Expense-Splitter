import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { ApiError, authorizeTripFromRequest, errorResponse } from "@/lib/api-server";
import { getPrisma } from "@/lib/db";
import { getTripFinancialSnapshot } from "@/lib/financial-server";
import { matchesSettlementRequest } from "@/lib/settlement-idempotency";
import { formatValidationError, settlementSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };


export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id: tripId } = await context.params;
    await authorizeTripFromRequest(tripId, request);
    const snapshot = await getTripFinancialSnapshot(getPrisma(), tripId);
    const people = new Map(snapshot.participants.map((person) => [person.id, person]));
    const initialDebtPaise = snapshot.initialBalances
      .filter((balance) => balance.netPaise < 0)
      .reduce((sum, balance) => sum - balance.netPaise, 0);
    return NextResponse.json({
      initialDebtPaise,
      outstandingPaise: snapshot.balances
        .filter((balance) => balance.netPaise < 0)
        .reduce((sum, balance) => sum - balance.netPaise, 0),
      plan: snapshot.plan,
      transfers: snapshot.plan.transfers.map((transfer) => ({
        ...transfer,
        from: people.get(transfer.fromParticipantId),
        to: people.get(transfer.toParticipantId),
      })),
      repayments: snapshot.repayments.map((repayment) => ({
        ...repayment,
        from: people.get(repayment.fromParticipantId),
        to: people.get(repayment.toParticipantId),
      })),
      balances: snapshot.balances,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id: tripId } = await context.params;
    await authorizeTripFromRequest(tripId, request);
    const parsed = settlementSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(formatValidationError(parsed.error), 400, "VALIDATION_ERROR");
    }

    const prisma = getPrisma();
    const existing = await prisma.settlement.findUnique({
      where: { idempotencyKey: parsed.data.idempotencyKey },
    });
    if (existing) {
      if (!matchesSettlementRequest(existing, tripId, parsed.data)) {
        throw new ApiError("This payment request has already been used.", 409, "IDEMPOTENCY_CONFLICT");
      }
      return NextResponse.json({ repayment: existing, duplicate: true });
    }

    try {
      const repayment = await prisma.$transaction(
        async (transaction) => {
          const current = await transaction.settlement.findUnique({
            where: { idempotencyKey: parsed.data.idempotencyKey },
          });
          if (current) {
            if (!matchesSettlementRequest(current, tripId, parsed.data)) {
              throw new ApiError("This payment request has already been used.", 409, "IDEMPOTENCY_CONFLICT");
            }
            return current;
          }

          const snapshot = await getTripFinancialSnapshot(transaction, tripId);
          const fromBalance = snapshot.balances.find(
            ({ participantId }) => participantId === parsed.data.fromParticipantId,
          );
          const toBalance = snapshot.balances.find(
            ({ participantId }) => participantId === parsed.data.toParticipantId,
          );
          if (
            !fromBalance ||
            !toBalance ||
            fromBalance.netPaise >= 0 ||
            toBalance.netPaise <= 0 ||
            parsed.data.fromParticipantId === parsed.data.toParticipantId
          ) {
            throw new ApiError(
              "Choose a participant who currently owes and one who is owed.",
              400,
              "INVALID_REPAYMENT_DIRECTION",
            );
          }
          const maximum = Math.min(-fromBalance.netPaise, toBalance.netPaise);
          if (parsed.data.amountPaise > maximum) {
            throw new ApiError(
              "Payment exceeds the remaining amount between these balances.",
              400,
              "OVERPAYMENT",
            );
          }

          const created = await transaction.settlement.create({
            data: {
              tripId,
              fromParticipantId: parsed.data.fromParticipantId,
              toParticipantId: parsed.data.toParticipantId,
              amountPaise: parsed.data.amountPaise,
              idempotencyKey: parsed.data.idempotencyKey,
            },
          });
          await transaction.auditLog.create({
            data: {
              tripId,
              action: "recorded",
              entityType: "settlement",
              entityId: created.id,
              details: {
                fromParticipantId: created.fromParticipantId,
                toParticipantId: created.toParticipantId,
                amountPaise: created.amountPaise,
              },
            },
          });
          return created;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return NextResponse.json({ repayment }, { status: 201 });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new ApiError(
          "Balances changed while recording this payment. Refresh and try again.",
          409,
          "BALANCE_CHANGED",
        );
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const duplicate = await prisma.settlement.findUnique({
          where: { idempotencyKey: parsed.data.idempotencyKey },
        });
        if (duplicate && matchesSettlementRequest(duplicate, tripId, parsed.data)) {
          return NextResponse.json({ repayment: duplicate, duplicate: true });
        }
      }
      throw error;
    }
  } catch (error) {
    return errorResponse(error);
  }
}
