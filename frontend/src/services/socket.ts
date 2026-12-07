import { io, Socket } from 'socket.io-client';
import { BookingEventPayload, RoomAvailabilityPayload, NotificationPayload } from '@types';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000';

type EventHandler<T> = (data: T) => void;

class SocketService {
  private socket: Socket | null = null;
  private connected = false;
  private eventHandlers: Map<string, Set<EventHandler<any>>> = new Map();

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.socket?.connected) {
        resolve();
        return;
      }

      this.socket = io(SOCKET_URL, {
        withCredentials: true,
        transports: ['websocket', 'polling'],
        autoConnect: true,
      });

      this.socket.on('connect', () => {
        this.connected = true;
        console.log('Socket connected');
        resolve();
      });

      this.socket.on('disconnect', () => {
        this.connected = false;
        console.log('Socket disconnected');
      });

      this.socket.on('connect_error', (err) => {
        console.error('Socket connection error:', err);
        reject(err);
      });

      this.socket.onAny((event, data) => {
        const handlers = this.eventHandlers.get(event);
        if (handlers) {
          handlers.forEach(handler => handler(data));
        }
      });
    });
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }

  on<T>(event: string, handler: EventHandler<T>): () => void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);
    
    return () => {
      this.eventHandlers.get(event)?.delete(handler);
    };
  }

  off(event: string, handler: EventHandler<any>): void {
    this.eventHandlers.get(event)?.delete(handler);
  }

  emit(event: string, data: unknown): void {
    this.socket?.emit(event, data);
  }

  joinBooking(bookingId: string): void {
    this.emit('booking:join', bookingId);
  }

  leaveBooking(bookingId: string): void {
    this.emit('booking:leave', bookingId);
  }

  onBookingCreated(handler: EventHandler<BookingEventPayload>): () => void {
    return this.on('booking:created', handler);
  }

  onBookingUpdated(handler: EventHandler<BookingEventPayload>): () => void {
    return this.on('booking:updated', handler);
  }

  onBookingCancelled(handler: EventHandler<BookingEventPayload>): () => void {
    return this.on('booking:cancelled', handler);
  }

  onRoomAvailabilityChanged(handler: EventHandler<RoomAvailabilityPayload>): () => void {
    return this.on('room:availability-changed', handler);
  }

  onNotification(handler: EventHandler<NotificationPayload>): () => void {
    return this.on('notification:new', handler);
  }
}

export const socketService = new SocketService();