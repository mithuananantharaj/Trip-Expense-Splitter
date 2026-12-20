export type ParticipantId = string;

export interface Share {
  participantId: ParticipantId;
  amountPaise: number;
}

export interface ItemizedBillLine {
  name: string;
  quantity: number;
  unitPricePaise: number;
  gstBasisPoints: number;
  participantIds: ParticipantId[];
}

export interface ItemizedLineResult {
  name: string;
  quantity: number;
  unitPricePaise: number;
  subtotalPaise: number;
  gstPaise: number;
  totalPaise: number;
  shares: Share[];
}

export interface ItemizedBillResult {
  subtotalPaise: number;
  gstPaise: number;
  totalPaise: number;
  shares: Share[];
  lines: ItemizedLineResult[];
}

export interface ExpenseForBalance {
  paidById: ParticipantId;
  amountPaise: number;
  shares: Share[];
}

export interface RepaymentForBalance {
  fromParticipantId: ParticipantId;
  toParticipantId: ParticipantId;
  amountPaise: number;
}

export interface ParticipantBalance {
  participantId: ParticipantId;
  paidPaise: number;
  sharePaise: number;
  netPaise: number;
}

export interface SuggestedTransfer {
  fromParticipantId: ParticipantId;
  toParticipantId: ParticipantId;
  amountPaise: number;
}

export interface SettlementPlan {
  transfers: SuggestedTransfer[];
  optimal: boolean;
}

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

function assertSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be a safe integer.`);
  }
}

function assertNonNegativePaise(value: number, label: string): void {
  assertSafeInteger(value, label);
  if (value < 0) {
    throw new RangeError(`${label} cannot be negative.`);
  }
}

function toSafeNumber(value: bigint, label: string): number {
  if (value < BigInt(0) || value > MAX_SAFE_BIGINT) {
    throw new RangeError(`${label} is outside the supported range.`);
  }
  return Number(value);
}

function sumSafe(values: number[], label: string): number {
  const total = values.reduce((sum, value) => sum + BigInt(value), BigInt(0));
  if (total > MAX_SAFE_BIGINT || total < -MAX_SAFE_BIGINT) {
    throw new RangeError(`${label} is outside the supported range.`);
  }
  return Number(total);
}

function uniqueParticipants(participantIds: ParticipantId[]): ParticipantId[] {
  const unique = [...new Set(participantIds)];
  if (unique.length === 0 || unique.length !== participantIds.length) {
    throw new RangeError("Choose at least one unique participant.");
  }
  if (unique.some((id) => !id.trim())) {
    throw new RangeError("Participant IDs cannot be empty.");
  }
  return unique;
}

export function allocateEqually(
  amountPaise: number,
  participantIds: ParticipantId[],
): Share[] {
  assertNonNegativePaise(amountPaise, "Amount");
  const participants = uniqueParticipants(participantIds);
  const base = Math.floor(amountPaise / participants.length);
  const remainder = amountPaise % participants.length;

  return participants.map((participantId, index) => ({
    participantId,
    amountPaise: base + (index < remainder ? 1 : 0),
  }));
}

function roundHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator + denominator / BigInt(2)) / denominator;
}

function addShares(target: Map<ParticipantId, number>, shares: Share[]): void {
  for (const share of shares) {
    const updated = BigInt(target.get(share.participantId) ?? 0) + BigInt(share.amountPaise);
    target.set(share.participantId, toSafeNumber(updated, "Participant share"));
  }
}

export function calculateItemizedBill(lines: ItemizedBillLine[]): ItemizedBillResult {
  if (lines.length === 0) {
    throw new RangeError("An itemized bill must contain at least one item.");
  }

  const aggregatedShares = new Map<ParticipantId, number>();
  const results: ItemizedLineResult[] = [];

  for (const line of lines) {
    if (!line.name.trim()) {
      throw new RangeError("Every bill item needs a name.");
    }
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) {
      throw new RangeError("Item quantity must be a positive whole number.");
    }
    assertNonNegativePaise(line.unitPricePaise, "Unit price");
    if (
      !Number.isSafeInteger(line.gstBasisPoints) ||
      line.gstBasisPoints < 0 ||
      line.gstBasisPoints > 10000
    ) {
      throw new RangeError("GST must be between 0% and 100%.");
    }

    const participants = uniqueParticipants(line.participantIds);
    const subtotal = BigInt(line.unitPricePaise) * BigInt(line.quantity);
    const tax = roundHalfUp(subtotal * BigInt(line.gstBasisPoints), BigInt(10000));
    const total = subtotal + tax;
    const totalPaise = toSafeNumber(total, "Item total");
    const shares = allocateEqually(totalPaise, participants);
    addShares(aggregatedShares, shares);

    results.push({
      name: line.name.trim(),
      quantity: line.quantity,
      unitPricePaise: line.unitPricePaise,
      subtotalPaise: toSafeNumber(subtotal, "Item subtotal"),
      gstPaise: toSafeNumber(tax, "Item GST"),
      totalPaise,
      shares,
    });
  }

  const subtotalPaise = sumSafe(results.map((line) => line.subtotalPaise), "Bill subtotal");
  const gstPaise = sumSafe(results.map((line) => line.gstPaise), "Bill GST");
  const totalPaise = sumSafe(results.map((line) => line.totalPaise), "Bill total");
  const shares = [...aggregatedShares.entries()].map(([participantId, amountPaise]) => ({
    participantId,
    amountPaise,
  }));

  if (sumSafe(shares.map((share) => share.amountPaise), "Allocated shares") !== totalPaise) {
    throw new Error("Itemized shares do not equal the bill total.");
  }

  return { subtotalPaise, gstPaise, totalPaise, shares, lines: results };
}

export function calculateBalances(
  participants: { id: ParticipantId }[],
  expenses: ExpenseForBalance[],
  repayments: RepaymentForBalance[] = [],
): ParticipantBalance[] {
  const ids = participants.map(({ id }) => id);
  if (new Set(ids).size !== ids.length || ids.some((id) => !id.trim())) {
    throw new RangeError("Participants must have unique, non-empty IDs.");
  }

  const knownIds = new Set(ids);
  const paid = new Map(ids.map((id) => [id, 0]));
  const shares = new Map(ids.map((id) => [id, 0]));
  const net = new Map(ids.map((id) => [id, 0]));

  for (const expense of expenses) {
    assertNonNegativePaise(expense.amountPaise, "Expense amount");
    if (!knownIds.has(expense.paidById)) {
      throw new RangeError("Expense payer is not part of this trip.");
    }
    const allocated = sumSafe(
      expense.shares.map((share) => share.amountPaise),
      "Expense shares",
    );
    if (allocated !== expense.amountPaise) {
      throw new RangeError("Expense shares must add up to the expense total.");
    }

    paid.set(
      expense.paidById,
      sumSafe([paid.get(expense.paidById) ?? 0, expense.amountPaise], "Paid total"),
    );
    net.set(
      expense.paidById,
      sumSafe([net.get(expense.paidById) ?? 0, expense.amountPaise], "Net balance"),
    );

    for (const share of expense.shares) {
      assertNonNegativePaise(share.amountPaise, "Participant share");
      if (!knownIds.has(share.participantId)) {
        throw new RangeError("Expense share belongs to someone outside this trip.");
      }
      shares.set(
        share.participantId,
        sumSafe([shares.get(share.participantId) ?? 0, share.amountPaise], "Share total"),
      );
      net.set(
        share.participantId,
        sumSafe([net.get(share.participantId) ?? 0, -share.amountPaise], "Net balance"),
      );
    }
  }

  for (const repayment of repayments) {
    assertNonNegativePaise(repayment.amountPaise, "Repayment amount");
    if (
      repayment.amountPaise === 0 ||
      repayment.fromParticipantId === repayment.toParticipantId ||
      !knownIds.has(repayment.fromParticipantId) ||
      !knownIds.has(repayment.toParticipantId)
    ) {
      throw new RangeError("Repayment participants or amount are invalid.");
    }
    net.set(
      repayment.fromParticipantId,
      sumSafe([net.get(repayment.fromParticipantId) ?? 0, repayment.amountPaise], "Net balance"),
    );
    net.set(
      repayment.toParticipantId,
      sumSafe([net.get(repayment.toParticipantId) ?? 0, -repayment.amountPaise], "Net balance"),
    );
  }

  const balances = participants.map(({ id }) => ({
    participantId: id,
    paidPaise: paid.get(id) ?? 0,
    sharePaise: shares.get(id) ?? 0,
    netPaise: net.get(id) ?? 0,
  }));

  if (sumSafe(balances.map((balance) => balance.netPaise), "Net balance total") !== 0) {
    throw new Error("Trip balances do not sum to zero.");
  }
  return balances;
}

function transfersForGroup(
  group: number[],
  balances: number[],
  participantIds: ParticipantId[],
): SuggestedTransfer[] {
  const debtors = group
    .filter((index) => balances[index] < 0)
    .map((index) => ({ index, remaining: -balances[index] }));
  const creditors = group
    .filter((index) => balances[index] > 0)
    .map((index) => ({ index, remaining: balances[index] }));
  const transfers: SuggestedTransfer[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amountPaise = Math.min(debtor.remaining, creditor.remaining);
    if (amountPaise <= 0) {
      throw new Error("Settlement engine generated a non-positive transfer.");
    }
    transfers.push({
      fromParticipantId: participantIds[debtor.index],
      toParticipantId: participantIds[creditor.index],
      amountPaise,
    });
    debtor.remaining -= amountPaise;
    creditor.remaining -= amountPaise;
    if (debtor.remaining === 0) debtorIndex += 1;
    if (creditor.remaining === 0) creditorIndex += 1;
  }

  if (debtorIndex !== debtors.length || creditorIndex !== creditors.length) {
    throw new Error("Settlement engine could not balance a zero-sum group.");
  }
  return transfers;
}

export function simplifyDebts(
  balances: ParticipantBalance[],
  exactLimit = 12,
): SettlementPlan {
  const ids = balances.map((balance) => balance.participantId);
  const amounts = balances.map((balance) => balance.netPaise);
  if (new Set(ids).size !== ids.length) {
    throw new RangeError("Balances must have unique participant IDs.");
  }
  for (const amount of amounts) assertSafeInteger(amount, "Net balance");
  if (sumSafe(amounts, "Net balance total") !== 0) {
    throw new RangeError("Net balances must sum to zero before settlement.");
  }

  const activeIndices = amounts
    .map((amount, index) => (amount === 0 ? -1 : index))
    .filter((index) => index >= 0);
  if (activeIndices.length === 0) return { transfers: [], optimal: true };

  const activeBalances = activeIndices.map((index) => amounts[index]);
  const activeIds = activeIndices.map((index) => ids[index]);
  const isExact = activeIndices.length <= exactLimit;

  if (!isExact) {
    const group = activeIndices.map((_, index) => index);
    return {
      transfers: transfersForGroup(group, activeBalances, activeIds),
      optimal: false,
    };
  }

  const count = activeIndices.length;
  const stateCount = 1 << count;
  const subsetSums = new Array<number>(stateCount).fill(0);
  for (let mask = 1; mask < stateCount; mask += 1) {
    const bit = mask & -mask;
    const index = 31 - Math.clz32(bit);
    subsetSums[mask] = sumSafe(
      [subsetSums[mask ^ bit], activeBalances[index]],
      "Settlement subset",
    );
  }

  const best = new Int16Array(stateCount).fill(-1);
  const choice = new Int32Array(stateCount).fill(-1);
  best[0] = 0;
  for (let mask = 1; mask < stateCount; mask += 1) {
    const firstBit = mask & -mask;
    for (let subset = mask; subset > 0; subset = (subset - 1) & mask) {
      if ((subset & firstBit) === 0 || subsetSums[subset] !== 0) continue;
      const remainder = mask ^ subset;
      if (best[remainder] < 0) continue;
      const candidate = best[remainder] + 1;
      if (candidate > best[mask]) {
        best[mask] = candidate;
        choice[mask] = subset;
      }
    }
  }

  const groups: number[][] = [];
  let remainingMask = stateCount - 1;
  while (remainingMask !== 0) {
    const subset = choice[remainingMask];
    if (subset < 0) {
      throw new Error("Settlement optimization failed to partition balances.");
    }
    const group = activeIndices
      .map((_, index) => index)
      .filter((index) => (subset & (1 << index)) !== 0);
    groups.push(group);
    remainingMask ^= subset;
  }

  return {
    transfers: groups.flatMap((group) =>
      transfersForGroup(group, activeBalances, activeIds),
    ),
    optimal: true,
  };
}

export function formatPaise(amountPaise: number): string {
  assertSafeInteger(amountPaise, "Amount");
  const isNegative = amountPaise < 0;
  const absolute = Math.abs(amountPaise);
  const rupees = Math.floor(absolute / 100);
  const paise = absolute % 100;
  const formattedRupees = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(rupees);
  const formatted = `₹${formattedRupees}${paise === 0 ? "" : `.${paise.toString().padStart(2, "0")}`}`;
  return isNegative ? `−${formatted}` : formatted;
}
