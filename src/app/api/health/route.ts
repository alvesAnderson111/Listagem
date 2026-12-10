import { NextResponse } from "next/server";
import { getStorageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    storage: getStorageMode(),
    authConfigured: Boolean(process.env.MUSE_API_TOKEN?.trim()),
    timestamp: new Date().toISOString(),
  });
}
