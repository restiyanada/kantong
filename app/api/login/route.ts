import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE_NAME, deriveAccessToken, safeEqual } from "@/lib/accessGate";

export async function POST(request: NextRequest) {
  let body: { password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : undefined;
  const configuredPassword = process.env.WEB_ACCESS_PASSWORD;

  if (!configuredPassword || !safeEqual(password, configuredPassword)) {
    return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ACCESS_COOKIE_NAME, deriveAccessToken(configuredPassword), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  });
  return response;
}
