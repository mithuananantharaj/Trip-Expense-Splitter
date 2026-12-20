import type { Prisma } from "@prisma/client";
import {
  allocateEqually,
  calculateItemizedBill,
  type ItemizedBillLine,
  type Share,
} from "@/lib/calculations/money";
import { ApiError } from "@/lib/api-server";
import type { expenseSchema } from "@/lib/validation";
import type { z } from "zod";

type ExpenseInput = z.infer<typeof expenseSchema>;

export async function writeExpense(
  transaction: Prisma.TransactionClient,
  tripId: string,
  input: ExpenseInput,
  expenseId?: string,
) {
  const participants = await transaction.participant.findMany({
    where: { tripId },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  const participantIds = participants.map(({ id }) => id);
  const validIds = new Set(participantIds);
  if (!validIds.has(input.paidById)) {
    throw new ApiError("The payer must be a participant in this trip.", 400, "INVALID_PAYER");
  }

  let amountPaise = input.amountPaise;
  let shares: Share[];
  let itemData: {
    name: string;
    quantity: number;
    unitPricePaise: number;
    gstBasisPoints: number;
    subtotalPaise: number;
    gstPaise: number;
    totalPaise: number;
    participantIds: string[];
  }[] = [];

  if (input.splitType === "ITEMIZED") {
    const lines: ItemizedBillLine[] = (input.items ?? []).map((line) => ({
      name: line.name,
      quantity: line.quantity,
      unitPricePaise: line.unitPricePaise,
      gstBasisPoints: line.gstBasisPoints,
      participantIds: line.participantIds,
    }));
    try {
      const bill = calculateItemizedBill(lines);
      if (bill.totalPaise !== input.amountPaise) {
        throw new ApiError(
          "The amount must match the itemized bill total.",
          400,
          "BILL_TOTAL_MISMATCH",
        );
      }
      amountPaise = bill.totalPaise;
      shares = bill.shares;
      itemData = bill.lines.map((line, index) => {
        const participantIdsForLine = lines[index].participantIds;
        if (participantIdsForLine.some((id) => !validIds.has(id))) {
          throw new ApiError(
            "Every item participant must belong to this trip.",
            400,
            "INVALID_PARTICIPANT",
          );
        }
        return {
          name: line.name,
          quantity: line.quantity,
          unitPricePaise: line.unitPricePaise,
          gstBasisPoints: lines[index].gstBasisPoints,
          subtotalPaise: line.subtotalPaise,
          gstPaise: line.gstPaise,
          totalPaise: line.totalPaise,
          participantIds: participantIdsForLine,
        };
      });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof RangeError) {
        throw new ApiError(error.message, 400, "INVALID_ITEMIZED_BILL");
      }
      throw error;
    }
  } else {
    const selectedIds =
      input.splitType === "EQUAL" ? participantIds : (input.participantIds ?? []);
    if (new Set(selectedIds).size !== selectedIds.length) {
      throw new ApiError("A participant can only be selected once.", 400, "DUPLICATE_PARTICIPANT");
    }
    if (selectedIds.some((id) => !validIds.has(id))) {
      throw new ApiError("Every split participant must belong to this trip.", 400, "INVALID_PARTICIPANT");
    }
    try {
      shares = allocateEqually(amountPaise, selectedIds);
    } catch (error) {
      if (error instanceof RangeError) {
        throw new ApiError(error.message, 400, "INVALID_SPLIT");
      }
      throw error;
    }
  }

  const date = new Date(`${input.expenseDate}T00:00:00.000Z`);
  const baseData = {
    title: input.title,
    amountPaise,
    category: input.category,
    expenseDate: date,
    splitType: input.splitType,
    notes: input.notes || null,
  };

  let saved;
  if (expenseId) {
    saved = await transaction.expense.update({
      where: { id: expenseId },
      data: { ...baseData, paidById: input.paidById },
    });
    await transaction.expenseShare.deleteMany({ where: { expenseId } });
    await transaction.billItem.deleteMany({ where: { expenseId } });
  } else {
    saved = await transaction.expense.create({
      data: {
        tripId,
        ...baseData,
        paidById: input.paidById,
      },
    });
  }

  await transaction.expenseShare.createMany({
    data: shares.map((share) => ({
      expenseId: saved.id,
      participantId: share.participantId,
      amountPaise: share.amountPaise,
    })),
  });

  for (const item of itemData) {
    const createdItem = await transaction.billItem.create({
      data: {
        expenseId: saved.id,
        name: item.name,
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        gstBasisPoints: item.gstBasisPoints,
        subtotalPaise: item.subtotalPaise,
        gstPaise: item.gstPaise,
        totalPaise: item.totalPaise,
      },
    });
    await transaction.billItemParticipant.createMany({
      data: item.participantIds.map((participantId) => ({
        billItemId: createdItem.id,
        participantId,
      })),
    });
  }

  return transaction.expense.findUniqueOrThrow({
    where: { id: saved.id },
    include: {
      paidBy: true,
      shares: { include: { participant: true } },
      billItems: { include: { participants: { include: { participant: true } } } },
    },
  });
}
