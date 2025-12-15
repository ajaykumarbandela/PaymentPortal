import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

/**
 * Next.js Middleware for Route Protection with RBAC
 * Enforces role-based access control at the edge
 */

// Define user roles
export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  FINANCE = 'finance',
  OPERATIONS = 'operations',
  VIEWER = 'viewer',
}

// Route access configuration
const PROTECTED_ROUTES: Record<string, UserRole[]> = {
  // Super Admin Only
  '/settings/users': [UserRole.SUPER_ADMIN],
  '/settings/api-keys': [UserRole.SUPER_ADMIN],
  '/settings/security': [UserRole.SUPER_ADMIN],
  
  // Finance & Super Admin
  '/refunds': [UserRole.SUPER_ADMIN, UserRole.FINANCE],
  '/settlements': [UserRole.SUPER_ADMIN, UserRole.FINANCE],
  '/payouts': [UserRole.SUPER_ADMIN, UserRole.FINANCE],
  '/reports/financial': [UserRole.SUPER_ADMIN, UserRole.FINANCE],
  
  // Finance & Operations & Super Admin
  '/payments': [UserRole.SUPER_ADMIN, UserRole.FINANCE, UserRole.OPERATIONS],
  '/disputes': [UserRole.SUPER_ADMIN, UserRole.FINANCE, UserRole.OPERATIONS],
  
  // All authenticated users
  '/dashboard': [UserRole.SUPER_ADMIN, UserRole.FINANCE, UserRole.OPERATIONS, UserRole.VIEWER],
  '/reports': [UserRole.SUPER_ADMIN, UserRole.FINANCE, UserRole.OPERATIONS, UserRole.VIEWER],
};

// Sensitive actions requiring additional checks
const SENSITIVE_ACTIONS: Record<string, UserRole[]> = {
  // Refund approval
  '/refunds/approve': [UserRole.SUPER_ADMIN, UserRole.FINANCE],
  
  // Settlement editing
  '/settlements/edit': [UserRole.SUPER_ADMIN, UserRole.FINANCE],
  '/settlements/approve': [UserRole.SUPER_ADMIN, UserRole.FINANCE],
  
  // Payout approval
  '/payouts/approve': [UserRole.SUPER_ADMIN, UserRole.FINANCE],
  
  // Configuration changes
  '/settings/tax-rules': [UserRole.SUPER_ADMIN],
  '/settings/commission-rules': [UserRole.SUPER_ADMIN],
  '/settings/payment-methods': [UserRole.SUPER_ADMIN],
  
  // User management
  '/settings/users/create': [UserRole.SUPER_ADMIN],
  '/settings/users/delete': [UserRole.SUPER_ADMIN],
};

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Public routes (login, auth pages, API routes, unauthorized page) - no protection
  if (pathname.startsWith('/login') || pathname.startsWith('/auth') || pathname.startsWith('/api/') || pathname.startsWith('/unauthorized')) {
    return NextResponse.next();
  }

  // Get JWT token from NextAuth
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  // Not authenticated - redirect to login
  if (!token) {
    const loginUrl = new URL('/auth/login', request.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const userRole = token.role as UserRole;

  // Check if route is protected
  for (const [route, allowedRoles] of Object.entries(PROTECTED_ROUTES)) {
    if (pathname.startsWith(route)) {
      if (!allowedRoles.includes(userRole)) {
        // Unauthorized - redirect to unauthorized error page
        const unauthorizedUrl = new URL('/unauthorized', request.url);
        unauthorizedUrl.searchParams.set('message', 'You do not have permission to access this page. Please contact your administrator.');
        unauthorizedUrl.searchParams.set('requestedPath', pathname);
        
        return NextResponse.redirect(unauthorizedUrl);
      }
    }
  }

  // Check sensitive actions
  for (const [action, allowedRoles] of Object.entries(SENSITIVE_ACTIONS)) {
    if (pathname.includes(action)) {
      if (!allowedRoles.includes(userRole)) {
        // Forbidden - return error response
        return new NextResponse(
          JSON.stringify({
            success: false,
            error: 'Forbidden',
            message: 'Insufficient permissions for this action',
          }),
          {
            status: 403,
            headers: { 'content-type': 'application/json' },
          }
        );
      }
    }
  }

  // Add security headers
  const response = NextResponse.next();
  
  // Security headers
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  // Add user info to headers (for server components)
  response.headers.set('X-User-Role', userRole);
  response.headers.set('X-User-Id', token.sub || '');
  
  return response;
}

// Configure which routes to run middleware on
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
};
