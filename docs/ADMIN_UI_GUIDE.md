# ExtraHand Admin UI - Developer Guide

## Table of Contents
1. [Overview](#1-overview)
2. [Getting Started](#2-getting-started)
3. [Project Structure](#3-project-structure)
4. [Authentication](#4-authentication)
5. [API Integration](#5-api-integration)
6. [Components](#6-components)
7. [State Management](#7-state-management)
8. [Styling](#8-styling)
9. [Real-time Updates](#9-real-time-updates)
10. [Testing](#10-testing)
11. [Deployment](#11-deployment)

---

## 1. Overview

The Admin UI is a Next.js 14 application providing the frontend interface for the ExtraHand Admin Portal.

### Tech Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| Next.js | 14.x | React framework |
| React | 18.x | UI library |
| TypeScript | 5.x | Type safety |
| Tailwind CSS | 3.x | Styling |
| NextAuth.js | 4.x | Authentication |
| SWR | 2.x | Data fetching |
| Socket.io | 4.x | Real-time updates |
| Recharts | 2.x | Charts/graphs |
| React Hook Form | 7.x | Forms |
| Zod | 3.x | Validation |

### Key Features

- Server-side rendering for SEO and performance
- Role-based UI components
- Real-time dashboard updates
- Responsive design (mobile-friendly)
- Dark mode support
- Accessibility (WCAG 2.1 AA)

---

## 2. Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Backend services running (see main README)

### Installation

```bash
cd Adminportal/admin-ui
npm install
```

### Environment Setup

Create `.env.local`:
```env
# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_WS_URL=ws://localhost:5008

# NextAuth Configuration
NEXTAUTH_URL=http://localhost:3002
NEXTAUTH_SECRET=your-nextauth-secret-key

# Feature Flags
NEXT_PUBLIC_ENABLE_DARK_MODE=true
NEXT_PUBLIC_ENABLE_WEBSOCKET=true
```

### Development

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint

# Run type checking
npm run type-check
```

---

## 3. Project Structure

```
admin-ui/
├── src/
│   ├── app/                    # App Router pages
│   │   ├── (auth)/            # Auth routes (no layout)
│   │   │   ├── login/
│   │   │   └── forgot-password/
│   │   ├── (dashboard)/       # Dashboard routes
│   │   │   ├── layout.tsx     # Dashboard layout
│   │   │   ├── page.tsx       # Home/dashboard
│   │   │   ├── payments/
│   │   │   ├── refunds/
│   │   │   ├── settlements/
│   │   │   ├── disputes/
│   │   │   ├── payouts/
│   │   │   ├── reports/
│   │   │   └── settings/
│   │   ├── api/               # API routes
│   │   │   └── auth/
│   │   ├── layout.tsx         # Root layout
│   │   └── globals.css        # Global styles
│   │
│   ├── components/            # React components
│   │   ├── ui/               # Base UI components
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── table.tsx
│   │   │   ├── modal.tsx
│   │   │   └── ...
│   │   ├── layout/           # Layout components
│   │   │   ├── header.tsx
│   │   │   ├── sidebar.tsx
│   │   │   └── footer.tsx
│   │   ├── payments/         # Payment components
│   │   ├── refunds/          # Refund components
│   │   └── charts/           # Chart components
│   │
│   ├── lib/                  # Utilities
│   │   ├── api-client.ts     # API client
│   │   ├── auth.ts           # Auth utilities
│   │   ├── utils.ts          # General utilities
│   │   └── websocket.ts      # WebSocket client
│   │
│   ├── hooks/                # Custom hooks
│   │   ├── use-payments.ts
│   │   ├── use-refunds.ts
│   │   └── use-socket.ts
│   │
│   ├── types/                # TypeScript types
│   │   ├── api.ts
│   │   ├── auth.ts
│   │   └── models.ts
│   │
│   ├── middleware.ts         # Route middleware
│   └── providers.tsx         # Context providers
│
├── public/                   # Static assets
├── tailwind.config.js
├── next.config.js
└── package.json
```

---

## 4. Authentication

### NextAuth Configuration

The app uses NextAuth.js with credentials provider:

```typescript
// src/app/api/auth/[...nextauth]/route.ts
import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';

export const authOptions = {
  providers: [
    CredentialsProvider({
      credentials: {
        email: { type: 'email' },
        password: { type: 'password' },
      },
      async authorize(credentials) {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
          method: 'POST',
          body: JSON.stringify(credentials),
          headers: { 'Content-Type': 'application/json' },
        });
        
        const data = await res.json();
        if (res.ok && data.success) {
          return {
            id: data.data.user.id,
            email: data.data.user.email,
            name: data.data.user.name,
            role: data.data.user.role,
            accessToken: data.data.accessToken,
          };
        }
        return null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.accessToken = user.accessToken;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.role = token.role;
      session.accessToken = token.accessToken;
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
};
```

### Using Authentication

```typescript
// In Server Components
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  
  if (!session) {
    redirect('/login');
  }
  
  return <Dashboard user={session.user} />;
}

// In Client Components
'use client';
import { useSession } from 'next-auth/react';

export function UserMenu() {
  const { data: session, status } = useSession();
  
  if (status === 'loading') return <Skeleton />;
  if (!session) return null;
  
  return <span>{session.user.name}</span>;
}
```

### Protected Routes

Routes are protected via middleware:

```typescript
// src/middleware.ts
import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;
    
    // Role-based protection
    const adminOnlyPaths = ['/settings/users', '/settings/api-keys'];
    if (adminOnlyPaths.some(p => path.startsWith(p))) {
      if (token?.role !== 'super_admin') {
        return NextResponse.redirect(new URL('/unauthorized', req.url));
      }
    }
    
    return NextResponse.next();
  },
  {
    pages: { signIn: '/login' },
  }
);

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|login).*)'],
};
```

---

## 5. API Integration

### API Client

```typescript
// src/lib/api-client.ts
import axios from 'axios';
import { getSession } from 'next-auth/react';

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  timeout: 30000,
});

// Add auth token to requests
apiClient.interceptors.request.use(async (config) => {
  const session = await getSession();
  if (session?.accessToken) {
    config.headers.Authorization = `Bearer ${session.accessToken}`;
  }
  return config;
});

// Handle errors globally
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired, redirect to login
      window.location.href = '/login?error=session_expired';
    }
    return Promise.reject(error);
  }
);

export default apiClient;
```

### Data Fetching with SWR

```typescript
// src/hooks/use-payments.ts
import useSWR from 'swr';
import apiClient from '@/lib/api-client';

interface UsePaymentsParams {
  page?: number;
  limit?: number;
  status?: string;
  method?: string;
}

export function usePayments(params: UsePaymentsParams = {}) {
  const queryString = new URLSearchParams(
    Object.entries(params)
      .filter(([_, v]) => v !== undefined)
      .map(([k, v]) => [k, String(v)])
  ).toString();

  const { data, error, isLoading, mutate } = useSWR(
    `/payments?${queryString}`,
    (url) => apiClient.get(url).then((res) => res.data.data),
    {
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  return {
    payments: data?.payments ?? [],
    pagination: data?.pagination,
    isLoading,
    error,
    refresh: mutate,
  };
}
```

### Server Actions

```typescript
// src/app/(dashboard)/refunds/actions.ts
'use server';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { revalidatePath } from 'next/cache';

export async function approveRefund(refundId: string, notes?: string) {
  const session = await getServerSession(authOptions);
  
  if (!session || !['super_admin', 'finance'].includes(session.user.role)) {
    throw new Error('Unauthorized');
  }
  
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/refunds/${refundId}/approve`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.accessToken}`,
      },
      body: JSON.stringify({ approvalNotes: notes }),
    }
  );
  
  if (!response.ok) {
    throw new Error('Failed to approve refund');
  }
  
  revalidatePath('/refunds');
  return { success: true };
}
```

---

## 6. Components

### UI Component Library

The project uses a custom component library based on Tailwind:

```typescript
// src/components/ui/button.tsx
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border border-input bg-background hover:bg-accent',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  isLoading,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={isLoading}
      {...props}
    >
      {isLoading && <Spinner className="mr-2 h-4 w-4" />}
      {children}
    </button>
  );
}
```

### Data Table Component

```typescript
// src/components/ui/data-table.tsx
'use client';

import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  type ColumnDef,
} from '@tanstack/react-table';

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
  };
  onPageChange?: (page: number) => void;
  isLoading?: boolean;
}

export function DataTable<T>({
  columns,
  data,
  pagination,
  onPageChange,
  isLoading,
}: DataTableProps<T>) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (isLoading) {
    return <TableSkeleton columns={columns.length} />;
  }

  return (
    <div>
      <table className="w-full">
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <th key={header.id}>
                  {flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      
      {pagination && (
        <Pagination
          page={pagination.page}
          totalPages={Math.ceil(pagination.total / pagination.limit)}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}
```

### Role-Based Components

```typescript
// src/components/auth/role-gate.tsx
'use client';

import { useSession } from 'next-auth/react';
import type { UserRole } from '@/types/auth';

interface RoleGateProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function RoleGate({ allowedRoles, children, fallback = null }: RoleGateProps) {
  const { data: session } = useSession();
  
  if (!session) return null;
  
  if (!allowedRoles.includes(session.user.role)) {
    return <>{fallback}</>;
  }
  
  return <>{children}</>;
}

// Usage
<RoleGate allowedRoles={['super_admin', 'finance']}>
  <Button onClick={handleApprove}>Approve Refund</Button>
</RoleGate>
```

---

## 7. State Management

### Global State with Context

```typescript
// src/providers/dashboard-provider.tsx
'use client';

import { createContext, useContext, useState, useEffect } from 'react';
import { useSocket } from '@/hooks/use-socket';

interface DashboardState {
  notifications: Notification[];
  pendingRefunds: number;
  activeDisputes: number;
}

const DashboardContext = createContext<DashboardState | null>(null);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DashboardState>({
    notifications: [],
    pendingRefunds: 0,
    activeDisputes: 0,
  });
  
  const socket = useSocket();
  
  useEffect(() => {
    if (!socket) return;
    
    socket.on('notification', (notification) => {
      setState((prev) => ({
        ...prev,
        notifications: [notification, ...prev.notifications].slice(0, 50),
      }));
    });
    
    socket.on('stats:update', (stats) => {
      setState((prev) => ({ ...prev, ...stats }));
    });
    
    return () => {
      socket.off('notification');
      socket.off('stats:update');
    };
  }, [socket]);
  
  return (
    <DashboardContext.Provider value={state}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) throw new Error('useDashboard must be used within DashboardProvider');
  return context;
}
```

### URL State with nuqs

```typescript
// src/app/(dashboard)/payments/page.tsx
'use client';

import { useQueryState, parseAsInteger, parseAsString } from 'nuqs';
import { usePayments } from '@/hooks/use-payments';

export default function PaymentsPage() {
  const [page, setPage] = useQueryState('page', parseAsInteger.withDefault(1));
  const [status, setStatus] = useQueryState('status', parseAsString);
  const [method, setMethod] = useQueryState('method', parseAsString);
  
  const { payments, pagination, isLoading } = usePayments({
    page,
    status: status ?? undefined,
    method: method ?? undefined,
  });
  
  return (
    <div>
      <Filters
        status={status}
        method={method}
        onStatusChange={setStatus}
        onMethodChange={setMethod}
      />
      <DataTable
        data={payments}
        pagination={pagination}
        onPageChange={setPage}
        isLoading={isLoading}
      />
    </div>
  );
}
```

---

## 8. Styling

### Tailwind Configuration

```javascript
// tailwind.config.js
module.exports = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
```

### CSS Variables for Theming

```css
/* src/app/globals.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --primary: 221.2 83.2% 53.3%;
    --primary-foreground: 210 40% 98%;
    /* ... more variables */
  }

  .dark {
    --background: 222.2 84% 4.9%;
    --foreground: 210 40% 98%;
    --primary: 217.2 91.2% 59.8%;
    --primary-foreground: 222.2 47.4% 11.2%;
    /* ... more variables */
  }
}
```

---

## 9. Real-time Updates

### WebSocket Integration

```typescript
// src/lib/websocket.ts
import { io, Socket } from 'socket.io-client';
import { getSession } from 'next-auth/react';

let socket: Socket | null = null;

export async function connectSocket(): Promise<Socket> {
  if (socket?.connected) return socket;
  
  const session = await getSession();
  if (!session?.accessToken) throw new Error('Not authenticated');
  
  socket = io(process.env.NEXT_PUBLIC_WS_URL!, {
    auth: { token: session.accessToken },
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: 5,
  });
  
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
```

### WebSocket Hook

```typescript
// src/hooks/use-socket.ts
'use client';

import { useEffect, useState } from 'react';
import { Socket } from 'socket.io-client';
import { connectSocket, disconnectSocket } from '@/lib/websocket';
import { useSession } from 'next-auth/react';

export function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const { status } = useSession();
  
  useEffect(() => {
    if (status !== 'authenticated') return;
    
    connectSocket()
      .then(setSocket)
      .catch(console.error);
    
    return () => disconnectSocket();
  }, [status]);
  
  return socket;
}
```

### Using Real-time Updates

```typescript
// src/app/(dashboard)/payments/page.tsx
'use client';

import { useSocket } from '@/hooks/use-socket';
import { usePayments } from '@/hooks/use-payments';
import { toast } from 'sonner';

export default function PaymentsPage() {
  const socket = useSocket();
  const { payments, refresh } = usePayments();
  
  useEffect(() => {
    if (!socket) return;
    
    socket.on('payment:created', (payment) => {
      toast.success(`New payment: ₹${payment.amount / 100}`);
      refresh();
    });
    
    socket.on('payment:captured', (payment) => {
      toast.success(`Payment captured: ₹${payment.amount / 100}`);
      refresh();
    });
    
    return () => {
      socket.off('payment:created');
      socket.off('payment:captured');
    };
  }, [socket, refresh]);
  
  return <PaymentsList payments={payments} />;
}
```

---

## 10. Testing

### Unit Testing with Jest

```typescript
// src/components/ui/button.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from './button';

describe('Button', () => {
  it('renders correctly', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole('button')).toHaveTextContent('Click me');
  });
  
  it('shows loading spinner when isLoading', () => {
    render(<Button isLoading>Submit</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });
  
  it('calls onClick handler', () => {
    const onClick = jest.fn();
    render(<Button onClick={onClick}>Click</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalled();
  });
});
```

### E2E Testing with Playwright

```typescript
// tests/e2e/payments.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Payments Page', () => {
  test.beforeEach(async ({ page }) => {
    // Login
    await page.goto('/login');
    await page.fill('[name="email"]', 'admin@test.com');
    await page.fill('[name="password"]', 'password');
    await page.click('button[type="submit"]');
    await page.waitForURL('/');
  });

  test('displays payment list', async ({ page }) => {
    await page.goto('/payments');
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(20);
  });

  test('filters by status', async ({ page }) => {
    await page.goto('/payments');
    await page.selectOption('[name="status"]', 'captured');
    await page.waitForURL(/status=captured/);
    // Verify filtered results
  });
});
```

### Running Tests

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Coverage report
npm run test:coverage
```

---

## 11. Deployment

### Build for Production

```bash
# Install dependencies
npm ci

# Build
npm run build

# Start
npm start
```

### Docker Deployment

```dockerfile
# Dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:18-alpine AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3002
CMD ["node", "server.js"]
```

### Environment Variables (Production)

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Yes | Backend API URL |
| `NEXT_PUBLIC_WS_URL` | Yes | WebSocket server URL |
| `NEXTAUTH_URL` | Yes | App URL |
| `NEXTAUTH_SECRET` | Yes | Auth secret (32+ chars) |

---

## Appendix: Component Reference

### Available Components

| Component | Import | Description |
|-----------|--------|-------------|
| Button | `@/components/ui/button` | Action buttons |
| Input | `@/components/ui/input` | Text inputs |
| Select | `@/components/ui/select` | Dropdowns |
| DataTable | `@/components/ui/data-table` | Data tables |
| Modal | `@/components/ui/modal` | Dialogs |
| Toast | `sonner` | Notifications |
| Card | `@/components/ui/card` | Content cards |
| Badge | `@/components/ui/badge` | Status badges |

### Color Scheme

| Color | Usage |
|-------|-------|
| Primary (Blue) | Primary actions, links |
| Success (Green) | Success states, completed |
| Warning (Yellow) | Warnings, pending |
| Destructive (Red) | Errors, delete actions |
| Muted (Gray) | Disabled, secondary text |
