import type { Prisma, PrismaClient } from "@prisma/client";
import {
  calculateBalances,
  simplifyDebts,
  type ParticipantBalance,
  type SettlementPlan,
} from "@/lib/calculations/money";

type DatabaseClient = PrismaClient | Prisma.TransactionClient;

export interface TripFinancialSnapshot {
  participants: { id: string; name: string; upiId: string | null }[];
  balances: ParticipantBalance[];
  initialBalances: ParticipantBalance[];
  plan: SettlementPlan;
  repayments: {
    id: string;
    fromParticipantId: string;
    toParticipantId: string;
    amountPaise: number;
    createdAt: Date;
  }[];
  totalSpendPaise: number;
}

export async function getTripFinancialSnapshot(
  database: DatabaseClient,
  tripId: string,
): Promise<TripFinancialSnapshot> {
  const participants = await database.participant.findMany({
    where: { tripId },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, upiId: true },
  });
  const expenses = await database.expense.findMany({
    where: { tripId },
    include: { shares: true },
    orderBy: { expenseDate: "desc" },
  });
  const settlements = await database.settlement.findMany({
    where: { tripId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      fromParticipantId: true,
      toParticipantId: true,
      amountPaise: true,
      createdAt: true,
    },
  });

  const expensesForCalculation = expenses.map((expense) => ({
    paidById: expense.paidById,
    amountPaise: expense.amountPaise,
    shares: expense.shares.map((share) => ({
      participantId: share.participantId,
      amountPaise: share.amountPaise,
    })),
  }));
  const initialBalances = calculateBalances(participants, expensesForCalculation);
  const balances = calculateBalances(
    participants,
    expensesForCalculation,
    settlements.map((settlement) => ({
      fromParticipantId: settlement.fromParticipantId,
      toParticipantId: settlement.toParticipantId,
      amountPaise: settlement.amountPaise,
    })),
  );

  return {
    participants,
    balances,
    initialBalances,
    plan: simplifyDebts(balances),
    repayments: settlements,
    totalSpendPaise: expenses.reduce((total, expense) => total + expense.amountPaise, 0),
  };
}
