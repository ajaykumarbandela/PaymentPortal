'use client';

import { createContext, useContext, useEffect, ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import { websocketClient } from '@/lib/websocket-client';

interface WebSocketContextType {
  isConnected: boolean;
  subscribe: (event: string, callback: (data: any) => void) => void;
  unsubscribe: (event: string, callback: (data: any) => void) => void;
  emit: (event: string, data: any) => void;
}

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

export function WebSocketProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status === 'authenticated' && session?.user) {
      // Connect WebSocket when user is authenticated
      websocketClient.connect(session.accessToken);
    }

    // Clean up WebSocket connection on unmount
    return () => {
      websocketClient.disconnect();
    };
  }, [session, status]);

  const value = {
    isConnected: websocketClient.isConnected(),
    subscribe: (event: string, callback: (data: any) => void) => {
      websocketClient.on(event, callback);
    },
    unsubscribe: (event: string, callback: (data: any) => void) => {
      websocketClient.off(event, callback);
    },
    emit: (event: string, data: any) => {
      websocketClient.emit(event, data);
    },
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (context === undefined) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
}