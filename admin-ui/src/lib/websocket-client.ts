import { io, Socket } from 'socket.io-client';
import { DefaultEventsMap } from '@socket.io/component-emitter';

class WebSocketClient {
  private socket: Socket<DefaultEventsMap, DefaultEventsMap> | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  connect(token?: string) {
    if (this.socket?.connected) {
      return;
    }

    // Get the base URL for WebSocket connection
    const baseUrl = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5002';
    
    this.socket = io(baseUrl, {
      transports: ['websocket'],
      auth: {
        token: token || localStorage.getItem('authToken') || '',
      },
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: this.reconnectDelay,
      timeout: 20000,
    });

    this.setupEventListeners();
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  private setupEventListeners() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('WebSocket connected:', this.socket?.id);
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      
      // Attempt to reconnect if it's not a manual disconnect
      if (reason !== 'io client disconnect') {
        this.handleReconnect();
      }
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      this.handleReconnect();
    });

    // Listen for real-time updates
    this.socket.on('payment_update', (data) => {
      console.log('Payment update received:', data);
      // Dispatch a custom event that components can listen to
      window.dispatchEvent(new CustomEvent('payment_update', { detail: data }));
    });

    this.socket.on('refund_update', (data) => {
      console.log('Refund update received:', data);
      // Dispatch a custom event that components can listen to
      window.dispatchEvent(new CustomEvent('refund_update', { detail: data }));
    });

    this.socket.on('settlement_update', (data) => {
      console.log('Settlement update received:', data);
      // Dispatch a custom event that components can listen to
      window.dispatchEvent(new CustomEvent('settlement_update', { detail: data }));
    });

    this.socket.on('payout_update', (data) => {
      console.log('Payout update received:', data);
      // Dispatch a custom event that components can listen to
      window.dispatchEvent(new CustomEvent('payout_update', { detail: data }));
    });
  }

  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      setTimeout(() => {
        if (this.socket) {
          this.socket.connect();
        }
      }, this.reconnectDelay * this.reconnectAttempts);
    } else {
      console.error('Max reconnect attempts reached');
    }
  }

  // Emit events to the server
  emit(event: string, data: any) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    } else {
      console.warn('Cannot emit event, WebSocket not connected');
    }
  }

  // Subscribe to events
  on(event: string, callback: (data: any) => void) {
    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  // Unsubscribe from events
  off(event: string, callback: (data: any) => void) {
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }

  isConnected(): boolean {
    return !!this.socket?.connected;
  }
}

// Export a singleton instance
export const websocketClient = new WebSocketClient();