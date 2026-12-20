import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { DEMO_ACCESS_TOKEN, hashAccessToken } from "@/lib/demo";
import { getPrisma } from "@/lib/db";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly code = "BAD_REQUEST",
  ) {
    super(message);
  }
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } },
      { status: 400 },
    );
  }
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  if (error instanceof Error && error.message.startsWith("Database is not configured")) {
    return NextResponse.json(
      {
        error: {
          code: "DATABASE_NOT_CONFIGURED",
          message: error.message,
        },
      },
      { status: 503 },
    );
  }
  console.error("API request failed:", error);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "The request could not be completed." } },
    { status: 500 },
  );
}

function isMatchingHash(actual: string, expected: string): boolean {
  const actualBytes = Buffer.from(actual, "hex");
  const expectedBytes = Buffer.from(expected, "hex");
  return (
    actualBytes.length === expectedBytes.length &&
    actualBytes.length > 0 &&
    timingSafeEqual(actualBytes, expectedBytes)
  );
}

export async function authorizeTrip(
  tripId: string,
  token: string | null,
): Promise<{ id: string; isDemo: boolean }> {
  const prisma = getPrisma();
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    select: { id: true, isDemo: true, accessTokenHash: true },
  });
  if (!trip) throw new ApiError("Trip not found.", 404, "NOT_FOUND");
  if (
    token &&
    isMatchingHash(hashAccessToken(token), trip.accessTokenHash) &&
    (!trip.isDemo || token === DEMO_ACCESS_TOKEN)
  ) {
    return { id: trip.id, isDemo: trip.isDemo };
  }
  throw new ApiError("A valid trip access key is required.", 403, "FORBIDDEN");
}

export async function authorizeTripFromRequest(
  tripId: string,
  request: NextRequest,
): Promise<{ id: string; isDemo: boolean }> {
  return authorizeTrip(tripId, request.headers.get("x-trip-access"));
}

export function parseAccessList(request: NextRequest): Record<string, string> {
  const header = request.headers.get("x-trip-access-list");
  if (!header) return {};
  try {
    const parsed: unknown = JSON.parse(header);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed) ||
      Object.keys(parsed).length > 50 ||
      Object.entries(parsed).some(
        ([id, token]) => !id || typeof token !== "string" || token.length > 256,
      )
    ) {
      throw new ApiError("Trip access list is invalid.", 400, "INVALID_ACCESS_LIST");
    }
    return parsed as Record<string, string>;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("Trip access list must be valid JSON.", 400, "INVALID_ACCESS_LIST");
  }
}
