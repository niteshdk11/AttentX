import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getUserFromToken } from "@/lib/auth";

function getRoleHome(role: string) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "canteen") return "/canteen";
  return "/dashboard";
}

export async function middleware(req: Request) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const pathname = req.url ? new URL(req.url).pathname : "";

  const isProtectedRoute =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/canteen");

  const isAuthPage =
    pathname.startsWith("/login") || pathname.startsWith("/register");

  // BLOCK ROOT ROUTE "/"
  if (pathname === "/") {
    if (token) {
      const payload = await getUserFromToken(token);
      if (payload) {
        return NextResponse.redirect(new URL(getRoleHome(payload.role), req.url));
      } else {
        return NextResponse.redirect(new URL("/login", req.url));
      }
    } else {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  // Protected routes
  if (isProtectedRoute) {
    if (!token) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    const payload = await getUserFromToken(token);
    if (!payload) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    // Role-based route restriction
    if (pathname.startsWith("/admin") && payload.role !== "admin") {
      return NextResponse.redirect(new URL(getRoleHome(payload.role), req.url));
    }

    if (pathname.startsWith("/dashboard") && payload.role !== "supervisor") {
      return NextResponse.redirect(new URL(getRoleHome(payload.role), req.url));
    }

    if (pathname.startsWith("/canteen") && payload.role !== "canteen") {
      return NextResponse.redirect(new URL(getRoleHome(payload.role), req.url));
    }

    // Redirect admin from "/admin" to "/admin/dashboard"
    if (pathname === "/admin" && payload.role === "admin") {
      return NextResponse.redirect(new URL("/admin/dashboard", req.url));
    }

    const response = NextResponse.next();
    response.headers.set("x-user-id", payload.id);
    response.headers.set("x-user-role", payload.role);
    return response;
  }

  // Auth-page redirects apply to navigation. Server Actions POST to the page URL.
  const isNavigation = req.method === "GET" || req.method === "HEAD";
  if (isAuthPage && isNavigation && token) {
    const payload = await getUserFromToken(token);
    if (payload) {
      return NextResponse.redirect(new URL(getRoleHome(payload.role), req.url));
    }
  }

  return NextResponse.next();
}

// Limit middleware to specific paths
export const config = {
  matcher: ["/", "/login", "/register", "/dashboard/:path*", "/admin/:path*", "/canteen/:path*"],
};
