export type ExpenseCategory =
  | "Food"
  | "Transport"
  | "Accommodation"
  | "Shopping"
  | "Activities"
  | "Other";

export type SplitType = "EQUAL" | "SELECTED" | "ITEMIZED";

export interface Participant {
  id: string;
  tripId?: string;
  name: string;
  upiId: string | null;
  createdAt?: string;
}

export interface ExpenseShare {
  id?: string;
  expenseId?: string;
  participantId: string;
  amountPaise: number;
  participant?: Participant;
}

export interface BillItem {
  id: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
  gstBasisPoints: number;
  subtotalPaise: number;
  gstPaise: number;
  totalPaise: number;
  participants: { participantId: string; participant: Participant }[];
}

export interface Expense {
  id: string;
  tripId: string;
  title: string;
  amountPaise: number;
  category: ExpenseCategory;
  expenseDate: string;
  splitType: SplitType;
  notes: string | null;
  paidById: string;
  paidBy: Participant;
  shares: ExpenseShare[];
  billItems: BillItem[];
  createdAt: string;
}

export interface Trip {
  id: string;
  name: string;
  destination: string;
  startDate: string | null;
  endDate: string | null;
  currency: string;
  coverImage: string | null;
  isDemo: boolean;
  updatedAt: string;
  participants: Participant[];
  totalSpendPaise: number;
  _count?: { expenses: number };
  expenses?: Expense[];
}

export interface Balance {
  participantId: string;
  paidPaise: number;
  sharePaise: number;
  netPaise: number;
  participant?: Participant;
  name?: string;
}

export interface Transfer {
  fromParticipantId: string;
  toParticipantId: string;
  amountPaise: number;
  from?: Participant;
  to?: Participant;
}

export interface Repayment extends Transfer {
  id: string;
  createdAt: string;
}

export interface SettlementData {
  outstandingPaise: number;
  initialDebtPaise: number;
  plan: { transfers: Transfer[]; optimal: boolean };
  transfers: Transfer[];
  repayments: Repayment[];
  balances: Balance[];
}

export interface AnalyticsData {
  totalSpendPaise: number;
  highestExpense: {
    id: string;
    title: string;
    amountPaise: number;
    category: ExpenseCategory;
    expenseDate: string;
  } | null;
  averageDailySpendPaise: number;
  categoryBreakdown: { category: ExpenseCategory; amountPaise: number }[];
  dailySpend: { date: string; amountPaise: number }[];
  participantBalances: Balance[];
  settlementCompletionPercent: number;
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}
