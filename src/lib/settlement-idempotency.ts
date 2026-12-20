import type { settlementSchema } from "@/lib/validation";
import type { z } from "zod";

type SettlementRequest = z.infer<typeof settlementSchema>;
type ExistingSettlement = Pick<
  SettlementRequest,
  "fromParticipantId" | "toParticipantId" | "amountPaise"
> & { tripId: string };

export function matchesSettlementRequest(
  existing: ExistingSettlement,
  tripId: string,
  request: SettlementRequest,
): boolean {
  return (
    existing.tripId === tripId &&
    existing.fromParticipantId === request.fromParticipantId &&
    existing.toParticipantId === request.toParticipantId &&
    existing.amountPaise === request.amountPaise
  );
}
