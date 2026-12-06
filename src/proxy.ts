import { NextResponse, type NextRequest } from "next/server";
import { isKnownPath, missingPath } from "@/lib/paths";
import { LOCALE_COOKIE, splitLocale } from "@/lib/i18n";

// 1. Languages: English pages live at unprefixed addresses and are served from
//    the [lang]=en routes behind the scenes; French pages live under /fr/.
//    /en/... is redirected to the unprefixed address so each page has one URL.
// 2. Unknown pages must answer 404, not a 200 page that says "not found" (search
//    engines call that a soft 404). With partial prerendering, dynamic routes can
//    start streaming a 200 before the page decides the slug is unknown, so the
//    check happens here, before rendering.
// 3. On the home page only, a first-time visitor whose browser asks for French
//    is sent to /fr/. Picking a language sets a cookie, which wins from then on.
export function proxy(request: NextRequest) {
  // 4. Atelino has no Server Actions. Requests that claim to call one are scanners
  //    probing for Next.js flaws: refuse them before Next tries to decode them.
  if (request.headers.has("next-action")) return new NextResponse(null, { status: 400 });

  const { pathname, search } = request.nextUrl;

  if (pathname === "/en" || pathname.startsWith("/en/")) {
    return NextResponse.redirect(new URL((pathname.slice(3) || "/") + search, request.url), 308);
  }

  const { locale, path } = splitLocale(pathname);
  if (!isKnownPath(path)) return NextResponse.rewrite(new URL(missingPath(locale), request.url));
  if (locale === "fr") return NextResponse.next();

  if (path === "/" && !request.cookies.get(LOCALE_COOKIE) && prefersFrench(request.headers.get("accept-language"))) {
    return NextResponse.redirect(new URL("/fr/" + search, request.url), 307);
  }
  return NextResponse.rewrite(new URL("/en" + path + search, request.url));
}

/** True when French ranks above English in Accept-Language. */
export function prefersFrench(header: string | null) {
  if (!header) return false;
  let fr = 0, en = 0;
  for (const part of header.split(",")) {
    const [tag, ...params] = part.trim().toLowerCase().split(";");
    const q = Number(params.find((p) => p.trim().startsWith("q="))?.split("=")[1] ?? 1);
    if (tag.startsWith("fr")) fr = Math.max(fr, q);
    if (tag.startsWith("en")) en = Math.max(en, q);
  }
  return fr > en;
}

export const config = {
  // Skip Next internals, the API and any path with a file extension.
  matcher: ["/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)"],
};
