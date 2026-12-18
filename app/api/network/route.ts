import { NextResponse, type NextRequest } from "next/server";
import { dbErrorResponse, getApiUser, badRequest, noStore, unauthorized } from "@/lib/auth/api";
import { withRls } from "@/lib/db";
import { loadNetwork } from "@/lib/panel-data";
import { isUiPreview, previewNetwork } from "@/lib/preview";
import { frontQuery } from "@/lib/validation";
import { requirePermission } from "@/lib/auth/permissions";

export async function GET(request: NextRequest) {
  const q = frontQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!q.success) return badRequest("Parameter front tidak valid.");
  const user = await getApiUser();
  if (!user) return unauthorized();
  const denied = await requirePermission(user.id, "network.view");
  if (denied) return denied;

  if (isUiPreview()) return NextResponse.json(previewNetwork(q.data.front), { headers: noStore });

  try {
    const body = await withRls(user.id, (tx) => loadNetwork(tx, q.data.front));
    return NextResponse.json(body, { headers: noStore });
  } catch (err) {
    return dbErrorResponse(err);
  }
}
