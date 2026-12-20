import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-server";
import { createArunachalDemo } from "@/lib/demo";
import { getPrisma } from "@/lib/db";

export async function POST() {
  try {
    const prisma = getPrisma();
    await prisma.$transaction((transaction) => createArunachalDemo(transaction));
    const trip = await prisma.trip.findUnique({
      where: { id: "demo-arunachal" },
      include: { participants: true },
    });
    return NextResponse.json({ trip });
  } catch (error) {
    return errorResponse(error);
  }
}
