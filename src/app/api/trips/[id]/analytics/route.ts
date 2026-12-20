import { NextRequest, NextResponse } from "next/server";
import { authorizeTripFromRequest, errorResponse } from "@/lib/api-server";
import { getPrisma } from "@/lib/db";
import { getTripFinancialSnapshot } from "@/lib/financial-server";

type RouteContext = { params: Promise<{ id: string }> };


export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id: tripId } = await context.params;
    await authorizeTripFromRequest(tripId, request);
    const prisma = getPrisma();
    const [snapshot, expenses, trip] = await Promise.all([
      getTripFinancialSnapshot(prisma, tripId),
      prisma.expense.findMany({
        where: { tripId },
        select: {
          id: true,
          title: true,
          category: true,
          amountPaise: true,
          expenseDate: true,
          paidById: true,
          shares: { select: { participantId: true, amountPaise: true } },
        },
        orderBy: { expenseDate: "asc" },
      }),
      prisma.trip.findUniqueOrThrow({ where: { id: tripId }, select: { startDate: true, endDate: true } }),
    ]);

    const categories = new Map<string, number>();
    const days = new Map<string, number>();
    for (const expense of expenses) {
      categories.set(
        expense.category,
        (categories.get(expense.category) ?? 0) + expense.amountPaise,
      );
      const day = expense.expenseDate.toISOString().slice(0, 10);
      days.set(day, (days.get(day) ?? 0) + expense.amountPaise);
    }
    const totalDebtBeforeRepayments = snapshot.initialBalances
      .filter((balance) => balance.netPaise < 0)
      .reduce((sum, balance) => sum - balance.netPaise, 0);
    const totalRepaid = snapshot.repayments.reduce(
      (sum, repayment) => sum + repayment.amountPaise,
      0,
    );
    const firstExpense = expenses[0]?.expenseDate;
    const lastExpense = expenses[expenses.length - 1]?.expenseDate;
    const start = trip.startDate ?? firstExpense;
    const end = trip.endDate ?? lastExpense;
    const daysCovered =
      start && end
        ? Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1)
        : expenses.length
          ? Math.max(
              1,
              Math.floor(
                ((firstExpense?.getTime() ?? 0) - (lastExpense?.getTime() ?? 0)) /
                  86_400_000,
              ) + 1,
            )
          : 0;
    const totalSpendPaise = expenses.reduce((sum, expense) => sum + expense.amountPaise, 0);

    return NextResponse.json({
      totalSpendPaise,
      highestExpense: expenses.reduce<(typeof expenses)[number] | null>(
        (highest, expense) =>
          highest === null || expense.amountPaise > highest.amountPaise ? expense : highest,
        null,
      ),
      averageDailySpendPaise: daysCovered
        ? Math.round(totalSpendPaise / daysCovered)
        : 0,
      categoryBreakdown: [...categories.entries()].map(([category, amountPaise]) => ({
        category,
        amountPaise,
      })),
      dailySpend: [...days.entries()].map(([date, amountPaise]) => ({ date, amountPaise })),
      participantBalances: snapshot.balances.map((balance) => ({
        ...balance,
        name: snapshot.participants.find((person) => person.id === balance.participantId)?.name,
      })),
      settlementCompletionPercent:
        totalDebtBeforeRepayments === 0
          ? 100
          : Math.min(100, Math.round((totalRepaid / totalDebtBeforeRepayments) * 100)),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
