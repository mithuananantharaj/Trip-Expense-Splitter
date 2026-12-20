import { z } from "zod";

const MAX_AMOUNT_PAISE = 2_147_483_647;

const participantName = z.string().trim().min(1, "Enter a participant name.").max(60);
const optionalUpiId = z
  .string()
  .trim()
  .max(255)
  .refine(
    (value) => value === "" || /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(value),
    "Enter a valid UPI ID, such as name@bank.",
  )
  .optional();

export const tripCreateSchema = z.object({
  name: z.string().trim().min(1, "Enter a trip name.").max(80),
  destination: z.string().trim().min(1, "Enter a destination.").max(100),
  startDate: z.string().date().optional().or(z.literal("")),
  endDate: z.string().date().optional().or(z.literal("")),
  participants: z.array(participantName).min(1, "Add at least one participant."),
});

export const tripUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  destination: z.string().trim().min(1).max(100).optional(),
  startDate: z.string().date().optional().or(z.literal("")).optional(),
  endDate: z.string().date().optional().or(z.literal("")).optional(),
});

export const participantCreateSchema = z.object({
  name: participantName,
  upiId: optionalUpiId,
});

export const participantUpdateSchema = z.object({
  name: participantName.optional(),
  upiId: optionalUpiId,
});

const lineSchema = z.object({
  name: z.string().trim().min(1).max(100),
  quantity: z.number().int().min(1).max(10_000),
  unitPricePaise: z.number().int().min(0).max(MAX_AMOUNT_PAISE),
  gstBasisPoints: z.number().int().min(0).max(10_000),
  participantIds: z.array(z.string().min(1)).min(1),
});

export const expenseSchema = z
  .object({
    title: z.string().trim().min(1, "Enter an expense title.").max(100),
    amountPaise: z.number().int().min(1).max(MAX_AMOUNT_PAISE),
    category: z.enum([
      "Food",
      "Transport",
      "Accommodation",
      "Shopping",
      "Activities",
      "Other",
    ]),
    expenseDate: z.string().date(),
    paidById: z.string().min(1),
    splitType: z.enum(["EQUAL", "SELECTED", "ITEMIZED"]),
    participantIds: z.array(z.string().min(1)).optional(),
    items: z.array(lineSchema).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((expense, context) => {
    if (expense.splitType === "ITEMIZED" && (!expense.items || expense.items.length === 0)) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message: "Add at least one item to the itemized bill.",
      });
    }
    if (
      expense.splitType !== "ITEMIZED" &&
      (!expense.participantIds || expense.participantIds.length === 0)
    ) {
      context.addIssue({
        code: "custom",
        path: ["participantIds"],
        message: "Choose at least one participant.",
      });
    }
  });

export const settlementSchema = z.object({
  fromParticipantId: z.string().min(1),
  toParticipantId: z.string().min(1),
  amountPaise: z.number().int().min(1).max(MAX_AMOUNT_PAISE),
  idempotencyKey: z.string().uuid(),
});

export function formatValidationError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "The submitted data is invalid.";
}
