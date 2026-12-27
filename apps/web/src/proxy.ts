import { type NextRequest, NextResponse } from "next/server";

/** A convenience, not a protection: it spares signed-out visitors an empty page. The API checks every request itself. */
export function proxy(request: NextRequest) {
  if (request.cookies.has("pp_session")) return NextResponse.next();
  const url = new URL("/login", request.url);
  url.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/dashboard/:path*", "/settings/:path*"] };
