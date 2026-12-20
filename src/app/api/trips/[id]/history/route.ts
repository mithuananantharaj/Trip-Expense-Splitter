import { NextRequest, NextResponse } from "next/server";
import { authorizeTripFromRequest, errorResponse } from "@/lib/api-server";
import { getPrisma } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };


export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id: tripId } = await context.params;
    await authorizeTripFromRequest(tripId, request);
    const history = await getPrisma().auditLog.findMany({
      where: { tripId },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ history });
  } catch (error) {
    return errorResponse(error);
  }
}
