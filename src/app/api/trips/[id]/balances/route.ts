import { NextRequest, NextResponse } from "next/server";
import { authorizeTripFromRequest, errorResponse } from "@/lib/api-server";
import { getPrisma } from "@/lib/db";
import { getTripFinancialSnapshot } from "@/lib/financial-server";

type RouteContext = { params: Promise<{ id: string }> };


export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id: tripId } = await context.params;
    await authorizeTripFromRequest(tripId, request);
    const [snapshot, expenses] = await Promise.all([
      getTripFinancialSnapshot(getPrisma(), tripId),
      getPrisma().expense.findMany({
        where: { tripId },
        select: { amountPaise: true },
      }),
    ]);
    return NextResponse.json({
      totalSpendPaise: expenses.reduce((sum, expense) => sum + expense.amountPaise, 0),
      balances: snapshot.balances.map((balance) => ({
        ...balance,
        participant: snapshot.participants.find(
          (participant) => participant.id === balance.participantId,
        ),
      })),
      settlementPlan: snapshot.plan,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
