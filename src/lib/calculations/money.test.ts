import { describe, expect, it } from "vitest";
import {
  allocateEqually,
  calculateBalances,
  calculateItemizedBill,
  formatPaise,
  simplifyDebts,
  type ExpenseForBalance,
  type ParticipantBalance,
} from "./money";

const participants = [
  { id: "aarav" },
  { id: "bhavya" },
  { id: "charan" },
  { id: "diya" },
];

const arunachalExpenses: ExpenseForBalance[] = [
  {
    paidById: "aarav",
    amountPaise: 40_000,
    shares: [
      { participantId: "aarav", amountPaise: 10_000 },
      { participantId: "bhavya", amountPaise: 10_000 },
      { participantId: "charan", amountPaise: 10_000 },
      { participantId: "diya", amountPaise: 10_000 },
    ],
  },
  {
    paidById: "bhavya",
    amountPaise: 90_000,
    shares: [
      { participantId: "bhavya", amountPaise: 30_000 },
      { participantId: "charan", amountPaise: 30_000 },
      { participantId: "diya", amountPaise: 30_000 },
    ],
  },
  {
    paidById: "charan",
    amountPaise: 111_000,
    shares: [
      { participantId: "aarav", amountPaise: 21_200 },
      { participantId: "bhavya", amountPaise: 21_200 },
      { participantId: "charan", amountPaise: 21_200 },
      { participantId: "diya", amountPaise: 47_400 },
    ],
  },
];

describe("exact-paisa calculations", () => {
  it("allocates odd paise deterministically without changing the total", () => {
    const shares = allocateEqually(100, ["a", "b", "c"]);
    expect(shares).toEqual([
      { participantId: "a", amountPaise: 34 },
      { participantId: "b", amountPaise: 33 },
      { participantId: "c", amountPaise: 33 },
    ]);
    expect(shares.reduce((sum, share) => sum + share.amountPaise, 0)).toBe(100);
  });

  it("rejects empty or repeated split participants", () => {
    expect(() => allocateEqually(100, [])).toThrow(/at least one/i);
    expect(() => allocateEqually(100, ["a", "a"])).toThrow(/unique/i);
  });

  it("rounds GST half up to one paisa and allocates every line exactly", () => {
    const bill = calculateItemizedBill([
      {
        name: "Taxable item",
        quantity: 1,
        unitPricePaise: 10,
        gstBasisPoints: 500,
        participantIds: ["a", "b", "c"],
      },
    ]);
    expect(bill.subtotalPaise).toBe(10);
    expect(bill.gstPaise).toBe(1);
    expect(bill.totalPaise).toBe(11);
    expect(bill.shares.map((share) => share.amountPaise)).toEqual([4, 4, 3]);
  });

  it("rejects invalid GST, quantity, and participant selections", () => {
    const line = {
      name: "Meal",
      quantity: 1,
      unitPricePaise: 100,
      gstBasisPoints: 0,
      participantIds: ["a"],
    };
    expect(() => calculateItemizedBill([{ ...line, gstBasisPoints: 10001 }])).toThrow(
      /GST/i,
    );
    expect(() => calculateItemizedBill([{ ...line, quantity: 0 }])).toThrow(
      /quantity/i,
    );
    expect(() => calculateItemizedBill([{ ...line, participantIds: [] }])).toThrow(
      /participant/i,
    );
  });

  it("matches the Arunachal worked example exactly", () => {
    const balances = calculateBalances(participants, arunachalExpenses);
    expect(balances).toEqual([
      { participantId: "aarav", paidPaise: 40_000, sharePaise: 31_200, netPaise: 8_800 },
      {
        participantId: "bhavya",
        paidPaise: 90_000,
        sharePaise: 61_200,
        netPaise: 28_800,
      },
      {
        participantId: "charan",
        paidPaise: 111_000,
        sharePaise: 61_200,
        netPaise: 49_800,
      },
      { participantId: "diya", paidPaise: 0, sharePaise: 87_400, netPaise: -87_400 },
    ]);
    expect(balances.reduce((sum, balance) => sum + balance.netPaise, 0)).toBe(0);

    const plan = simplifyDebts(balances);
    expect(plan.optimal).toBe(true);
    expect(plan.transfers).toEqual([
      { fromParticipantId: "diya", toParticipantId: "aarav", amountPaise: 8_800 },
      { fromParticipantId: "diya", toParticipantId: "bhavya", amountPaise: 28_800 },
      { fromParticipantId: "diya", toParticipantId: "charan", amountPaise: 49_800 },
    ]);
  });

  it("calculates every Arunachal restaurant line and share from item inputs", () => {
    const bill = calculateItemizedBill([
      {
        name: "Thukpa",
        quantity: 1,
        unitPricePaise: 60_000,
        gstBasisPoints: 500,
        participantIds: ["aarav", "bhavya", "charan"],
      },
      {
        name: "Special Platter",
        quantity: 1,
        unitPricePaise: 40_000,
        gstBasisPoints: 1800,
        participantIds: ["diya"],
      },
      {
        name: "Bottled Water",
        quantity: 1,
        unitPricePaise: 800,
        gstBasisPoints: 0,
        participantIds: ["aarav", "bhavya", "charan", "diya"],
      },
    ]);
    expect(bill.subtotalPaise).toBe(100_800);
    expect(bill.gstPaise).toBe(10_200);
    expect(bill.totalPaise).toBe(111_000);
    expect(Object.fromEntries(bill.shares.map((share) => [share.participantId, share.amountPaise]))).toEqual({
      aarav: 21_200,
      bhavya: 21_200,
      charan: 21_200,
      diya: 47_400,
    });
  });

  it("records partial repayments against outstanding balances", () => {
    const balances = calculateBalances(participants, arunachalExpenses, [
      { fromParticipantId: "diya", toParticipantId: "aarav", amountPaise: 2_000 },
    ]);
    expect(balances.find(({ participantId }) => participantId === "aarav")?.netPaise).toBe(
      6_800,
    );
    expect(balances.find(({ participantId }) => participantId === "diya")?.netPaise).toBe(
      -85_400,
    );
    expect(balances.reduce((sum, balance) => sum + balance.netPaise, 0)).toBe(0);
  });

  it("finds the minimum transfer count when two independent pairs settle", () => {
    const balances: ParticipantBalance[] = [
      { participantId: "a", paidPaise: 50, sharePaise: 0, netPaise: 50 },
      { participantId: "b", paidPaise: 50, sharePaise: 0, netPaise: 50 },
      { participantId: "c", paidPaise: 0, sharePaise: 50, netPaise: -50 },
      { participantId: "d", paidPaise: 0, sharePaise: 50, netPaise: -50 },
    ];
    const plan = simplifyDebts(balances);
    expect(plan.optimal).toBe(true);
    expect(plan.transfers).toHaveLength(2);
    expect(plan.transfers.every(({ amountPaise }) => amountPaise > 0)).toBe(true);
  });

  it("handles single-debtor and multiple-debtor settlement plans", () => {
    const oneDebtor = simplifyDebts([
      { participantId: "creditor", paidPaise: 20, sharePaise: 0, netPaise: 20 },
      { participantId: "debtor", paidPaise: 0, sharePaise: 20, netPaise: -20 },
    ]);
    expect(oneDebtor.transfers).toEqual([
      { fromParticipantId: "debtor", toParticipantId: "creditor", amountPaise: 20 },
    ]);

    const severalDebtors = simplifyDebts([
      { participantId: "a", paidPaise: 60, sharePaise: 0, netPaise: 60 },
      { participantId: "b", paidPaise: 40, sharePaise: 0, netPaise: 40 },
      { participantId: "c", paidPaise: 0, sharePaise: 30, netPaise: -30 },
      { participantId: "d", paidPaise: 0, sharePaise: 70, netPaise: -70 },
    ]);
    expect(severalDebtors.transfers.reduce((sum, transfer) => sum + transfer.amountPaise, 0)).toBe(
      100,
    );
    expect(severalDebtors.transfers.every(({ amountPaise }) => amountPaise > 0)).toBe(true);
  });

  it("returns an empty optimal plan when a trip has no balances", () => {
    const balances = calculateBalances([], []);
    expect(balances).toEqual([]);
    expect(simplifyDebts(balances)).toEqual({ transfers: [], optimal: true });

    const evenBalances: ParticipantBalance[] = [
      { participantId: "a", paidPaise: 100, sharePaise: 100, netPaise: 0 },
      { participantId: "b", paidPaise: 0, sharePaise: 0, netPaise: 0 },
    ];
    expect(simplifyDebts(evenBalances)).toEqual({ transfers: [], optimal: true });
  });

  it("uses a deterministic heuristic above the exact optimization limit", () => {
    const balances: ParticipantBalance[] = [
      ...Array.from({ length: 12 }, (_, index) => ({
        participantId: `creditor-${index}`,
        paidPaise: 1,
        sharePaise: 0,
        netPaise: 1,
      })),
      { participantId: "debtor", paidPaise: 0, sharePaise: 12, netPaise: -12 },
    ];
    const plan = simplifyDebts(balances);
    expect(plan.optimal).toBe(false);
    expect(plan.transfers).toHaveLength(12);
  });

  it("recalculates balances after an expense changes or is deleted", () => {
    const edited = arunachalExpenses.map((expense, index) =>
      index === 0
        ? {
            ...expense,
            amountPaise: 44_000,
            shares: allocateEqually(44_000, ["aarav", "bhavya", "charan", "diya"]),
          }
        : expense,
    );
    expect(calculateBalances(participants, edited)[0].netPaise).toBe(11_800);

    const withoutCab = calculateBalances(participants, [
      arunachalExpenses[0],
      arunachalExpenses[2],
    ]);
    expect(withoutCab.find(({ participantId }) => participantId === "diya")?.netPaise).toBe(
      -57_400,
    );
  });

  it("rejects malformed expense allocations and unbalanced settlement input", () => {
    expect(() =>
      calculateBalances(participants, [
        { paidById: "aarav", amountPaise: 100, shares: [{ participantId: "aarav", amountPaise: 99 }] },
      ]),
    ).toThrow(/add up/i);
    expect(() =>
      simplifyDebts([
        { participantId: "a", paidPaise: 1, sharePaise: 0, netPaise: 1 },
      ]),
    ).toThrow(/sum to zero/i);
  });

  it("formats paise without rounding away cents", () => {
    expect(formatPaise(8_800)).toBe("₹88");
    expect(formatPaise(100)).toBe("₹1");
    expect(formatPaise(101)).toBe("₹1.01");
    expect(formatPaise(-87_400)).toBe("−₹874");
  });
});
