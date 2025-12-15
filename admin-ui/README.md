# Admin Dashboard

Production-ready admin UI for payment management system built with Next.js 14, React Query, and TailwindCSS.

## Features

- **Dashboard**: KPIs (revenue, payments, success rate, pending refunds), revenue trend chart, transaction volume chart, recent activity
- **Payments Management**: Virtualized table for 100k+ payments, search/filter by status/method, payment detail view with timeline and fee breakdown, refund initiation
- **Refunds Management**: List view with approve/reject actions, refund detail with proration breakdown
- **Settlements**: List view with CSV export, UTR tracking, date range filtering
- **Webhooks**: Event monitoring, retry failed webhooks, payload viewer, metrics dashboard
- **Settings**: Commission rule management (percentage/flat/tiered), user management with role-based access, API key management (coming soon)
- **Authentication**: NextAuth with JWT, role-based access control, secure http-only cookies
- **Theme**: Dark/Light mode toggle with next-themes
- **Error Tracking**: Sentry integration for client and server-side errors

## Tech Stack

- **Framework**: Next.js 14.2.0 (App Router)
- **UI**: TailwindCSS 3.4.1, shadcn/ui (Radix UI primitives)
- **State Management**: @tanstack/react-query 5.28.0
- **Virtualization**: @tanstack/react-virtual 3.1.0
- **Authentication**: NextAuth 4.24.0
- **Charts**: Recharts 2.12.0
- **HTTP Client**: Axios 1.6.7
- **Icons**: Lucide React
- **Notifications**: Sonner
- **Error Tracking**: Sentry

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.local.example .env.local

# Edit .env.local with your configuration
# NEXTAUTH_URL=http://localhost:3000
# NEXTAUTH_SECRET=your-secret-key
# NEXT_PUBLIC_API_URL=http://localhost:4000/api
# NEXT_PUBLIC_SENTRY_DSN=your-sentry-dsn
```

### Development

```bash
# Run development server
npm run dev

# Open http://localhost:3000
```

### Build

```bash
# Build for production
npm run build

# Start production server
npm start
```

## Project Structure

```
admin-ui/
├── src/
│   ├── app/
│   │   ├── (dashboard)/          # Protected routes
│   │   │   ├── dashboard/        # Dashboard page
│   │   │   ├── payments/         # Payments list & detail
│   │   │   ├── refunds/          # Refunds management
│   │   │   ├── settlements/      # Settlements list
│   │   │   ├── webhooks/         # Webhook logs
│   │   │   └── settings/         # Admin settings
│   │   ├── auth/
│   │   │   └── login/            # Login page
│   │   ├── api/
│   │   │   └── auth/[...nextauth]/ # NextAuth API routes
│   │   ├── layout.tsx            # Root layout
│   │   └── globals.css           # Global styles
│   ├── components/
│   │   ├── ui/                   # shadcn/ui components
│   │   ├── sidebar.tsx           # Navigation sidebar
│   │   ├── header.tsx            # Top header
│   │   └── providers.tsx         # React Query & Auth providers
│   ├── lib/
│   │   ├── api-client.ts         # Axios client & API functions
│   │   ├── auth.ts               # NextAuth configuration
│   │   └── utils.ts              # Utility functions
│   └── types/
│       └── index.ts              # TypeScript type definitions
├── public/                       # Static assets
├── sentry.client.config.ts       # Sentry client config
├── sentry.server.config.ts       # Sentry server config
├── next.config.js                # Next.js configuration
├── tailwind.config.js            # Tailwind configuration
└── package.json
```

## Key Features

### Virtualized Tables

Payments list uses @tanstack/react-virtual to efficiently render 100k+ rows:

```tsx
const virtualizer = useVirtualizer({
  count: payments.length,
  getScrollElement: () => parentRef.current,
  estimateSize: () => 60,
  overscan: 10,
});
```

### API Client

Centralized API client with interceptors for auth, error handling, and correlation IDs:

```tsx
// Automatic token injection
instance.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-redirect on 401
instance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      window.location.href = '/auth/login';
    }
    return Promise.reject(error);
  }
);
```

### Authentication

NextAuth with JWT strategy and role-based access:

```tsx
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
    return session;
  },
}
```

### Theme Support

Dark/Light mode with next-themes and CSS variables:

```css
:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
}

.dark {
  --background: 222.2 84% 4.9%;
  --foreground: 210 40% 98%;
}
```

## Environment Variables

Required environment variables:

```bash
# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=generate-with-openssl-rand-base64-32

# API
NEXT_PUBLIC_API_URL=http://localhost:4000/api

# Sentry (optional)
NEXT_PUBLIC_SENTRY_DSN=https://xxx@sentry.io/xxx
```

## Available Scripts

- `npm run dev` - Start development server (port 3000)
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint
- `npm run type-check` - Run TypeScript type checking
- `npm run format` - Format code with Prettier

## API Integration

The admin UI expects the following backend API endpoints:

### Authentication
- `POST /api/auth/login` - User login

### Dashboard
- `GET /api/admin/dashboard/stats` - Dashboard KPIs
- `GET /api/admin/dashboard/chart` - Chart data (revenue, volume)
- `GET /api/admin/dashboard/activity` - Recent activity

### Payments
- `GET /api/admin/payments` - List payments (with pagination, search, filters)
- `GET /api/admin/payments/:id` - Payment details
- `POST /api/admin/payments/:id/capture` - Capture payment
- `GET /api/admin/payments/export` - Export CSV

### Refunds
- `GET /api/admin/refunds` - List refunds
- `POST /api/admin/refunds` - Create refund
- `POST /api/admin/refunds/:id/approve` - Approve refund
- `POST /api/admin/refunds/:id/reject` - Reject refund

### Settlements
- `GET /api/admin/settlements` - List settlements
- `GET /api/admin/settlements/export` - Export CSV

### Webhooks
- `GET /api/admin/webhooks` - List webhook events
- `GET /api/admin/webhooks/metrics` - Webhook metrics
- `POST /api/admin/webhooks/:id/retry` - Retry failed webhook

### Commission Rules
- `GET /api/admin/commission-rules` - List rules
- `POST /api/admin/commission-rules` - Create rule
- `DELETE /api/admin/commission-rules/:id` - Delete rule

### Users
- `GET /api/admin/users` - List users
- `POST /api/admin/users` - Create user

## Performance

- **Table Virtualization**: Renders only visible rows (~10-20 DOM elements) for 100k+ payments
- **React Query Caching**: Reduces API calls with intelligent cache invalidation
- **Server Components**: Default to Server Components, use 'use client' only when needed
- **Code Splitting**: Automatic route-based code splitting with Next.js App Router
- **Optimistic Updates**: UI updates immediately, rolls back on error

## Security

- **JWT in HTTP-only Cookies**: Prevents XSS attacks
- **Role-based Access Control**: Admin/Editor/Viewer roles
- **CSRF Protection**: NextAuth built-in CSRF tokens
- **API Request Signing**: Correlation IDs for request tracking
- **Input Validation**: Client-side validation before API calls

## Deployment

### Docker

```bash
# Build image
docker build -t admin-ui .

# Run container
docker run -p 3000:3000 --env-file .env.local admin-ui
```

### Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

## License

MIT
