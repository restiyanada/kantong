import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Light access gate (PRD section 3 / 8): single shared passphrase, not a
 * full auth system.
 *
 * Implemented as a plain Server Component check rather than middleware —
 * middleware/proxy runs on the Edge runtime, which hit an unrelated
 * Next.js/Turbopack bundling bug in this version. Checking inside the page
 * itself runs in the normal Node runtime and sidesteps that entirely; for
 * a single-page personal app there's no real downside to this approach.
 */
export const ACCESS_COOKIE_NAME = "kantong_access";

/** Constant-time equality for non-empty secrets; fails closed if either side is missing. */
export function safeEqual(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  if (!a || !b) return false;
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

/** Validates an `Authorization: Bearer <secret>` header, failing closed when the secret is unset. */
export function hasBearerToken(
  authHeader: string | null,
  expectedSecret: string | undefined
): boolean {
  if (!authHeader || !expectedSecret) return false;
  return safeEqual(authHeader, `Bearer ${expectedSecret}`);
}

/** Derives the cookie value from the passphrase so the raw passphrase is never stored in the cookie. */
export function deriveAccessToken(password: string): string {
  return createHmac("sha256", password).update("kantong:access:v1").digest("hex");
}

/** Call at the top of any Server Component that should require the passphrase. */
export async function requireAccess(): Promise<void> {
  const configuredPassword = process.env.WEB_ACCESS_PASSWORD;
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(ACCESS_COOKIE_NAME)?.value;

  const expectedToken = configuredPassword ? deriveAccessToken(configuredPassword) : undefined;
  if (!safeEqual(cookieValue, expectedToken)) {
    redirect("/login");
  }
}
