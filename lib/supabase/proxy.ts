import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export interface ProxySession {
  response: NextResponse;
  userId: string | null;
  /** Authenticator Assurance Level: aal2 = MFA terverifikasi pada sesi ini. */
  aal: "aal1" | "aal2" | null;
}

/** Refresh token sesi + baca AAL. Dipanggil dari proxy.ts. */
export async function refreshSession(request: NextRequest): Promise<ProxySession> {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { response, userId: null, aal: null };

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  // getUser() memvalidasi JWT ke server Auth (bukan sekadar decode cookie).
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { response, userId: null, aal: null };

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const level = aal?.currentLevel;
  return { response, userId: userData.user.id, aal: level === "aal2" ? "aal2" : level === "aal1" ? "aal1" : null };
}
