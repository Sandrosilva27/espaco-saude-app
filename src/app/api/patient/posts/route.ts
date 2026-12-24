import { NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/admin-serializers";
import { getServerSession } from "@/lib/auth/server-session";
import { SECURITY_API_HEADERS } from "@/lib/security/request-guard";
import type { ClinicPost } from "@/lib/firebase/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { posts: [] },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Não autenticado." },
      { status: 401, headers: SECURITY_API_HEADERS }
    );
  }

  try {
    const db = getAdminDb();
    const snap = await db.collection("posts").get();
    const posts = snap.docs.map(
      (doc) =>
        serializeDoc(
          doc.id,
          doc.data() as Record<string, unknown>
        ) as unknown as ClinicPost
    );

    return NextResponse.json(
      { posts },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { posts: [] },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  }
}
