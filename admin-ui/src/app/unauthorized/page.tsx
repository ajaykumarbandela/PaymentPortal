'use client';

import { useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle } from 'lucide-react';
import Link from 'next/link';

export default function UnauthorizedPage() {
  const searchParams = useSearchParams();
  const message = searchParams.get('message') || 'You do not have permission to access this resource.';
  const requestedPath = searchParams.get('requestedPath');

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertCircle className="h-6 w-6 text-destructive" />
            <CardTitle>Access Denied</CardTitle>
          </div>
          <CardDescription>You don't have permission to access this page</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-destructive/10 p-4">
            <p className="text-sm text-destructive">{message}</p>
            {requestedPath && (
              <p className="mt-2 text-xs text-muted-foreground">
                Requested path: <code className="rounded bg-muted px-1">{requestedPath}</code>
              </p>
            )}
          </div>
          
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              If you believe you should have access to this page, please contact your system administrator.
            </p>
          </div>

          <div className="flex gap-2">
            <Button asChild variant="outline" className="w-full">
              <Link href="/auth/login">Back to Login</Link>
            </Button>
            <Button asChild className="w-full">
              <Link href="/dashboard">Go to Dashboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
