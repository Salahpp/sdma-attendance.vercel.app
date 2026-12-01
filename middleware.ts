import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const loginPath = request.nextUrl.pathname.startsWith("/login");
  const passwordPath = request.nextUrl.pathname.startsWith("/change-password");
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items) => {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      }
    }
  });

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      // An auth refresh failure is a session issue. On login pages, don't redirect
      // repeatedly; clear the stale cookies and let the login form render.
      const redirect = loginPath ? response : NextResponse.redirect(new URL("/login?session=expired", request.url));
      request.cookies.getAll().filter((cookie) => cookie.name.startsWith("sb-")).forEach((cookie) => {
        redirect.cookies.set(cookie.name, "", { path: "/", maxAge: 0 });
      });
      return redirect;
    }
    const user = data.user;
    if (!user && !loginPath) return NextResponse.redirect(new URL("/login", request.url));
    if (user) {
      let mustChangePassword = false;
      try {
        const { data: profile } = await supabase.from("profiles").select("must_change_password").eq("id", user.id).maybeSingle();
        mustChangePassword = profile?.must_change_password === true;
      } catch {}
      if (mustChangePassword && !passwordPath) return NextResponse.redirect(new URL("/change-password", request.url));
      if (!mustChangePassword && passwordPath) return NextResponse.redirect(new URL("/", request.url));
      if (!mustChangePassword && loginPath) return NextResponse.redirect(new URL("/", request.url));
    }
    return response;
  } catch {
    // If auth infrastructure is temporarily unavailable, do not send the user to
    // a misleading offline page. Allow the login page to load, otherwise redirect.
    if (loginPath) return response;
    return NextResponse.redirect(new URL("/login?session=check", request.url));
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icon.svg|sw.js).*)"]
};
