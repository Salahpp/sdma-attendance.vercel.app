import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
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

  const isLogin = request.nextUrl.pathname.startsWith("/login");
  const isPasswordSetup = request.nextUrl.pathname.startsWith("/change-password");
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      if (isLogin) return response;
      const destination = request.nextUrl.clone();
      destination.pathname = "/login";
      destination.searchParams.set("session", "expired");
      return NextResponse.redirect(destination);
    }
    const user = data.user;
    if (!user && !isLogin) return NextResponse.redirect(new URL("/login", request.url));
    if (user) {
      const { data: profile } = await supabase.from("profiles").select("must_change_password").eq("id", user.id).maybeSingle();
      const mustChangePassword = profile?.must_change_password === true;
      if (mustChangePassword && !isPasswordSetup) return NextResponse.redirect(new URL("/change-password", request.url));
      if (!mustChangePassword && isPasswordSetup) return NextResponse.redirect(new URL("/", request.url));
      if (!mustChangePassword && isLogin) return NextResponse.redirect(new URL("/", request.url));
    }
    return response;
  } catch {
    // Auth refresh/network failures must not be disguised as the PWA offline page.
    if (isLogin) return response;
    return NextResponse.redirect(new URL("/login?session=check", request.url));
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icon.svg|sw.js).*)"]
};
