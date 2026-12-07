export const SocketEvents = {
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  CONNECT_ERROR: 'connect_error',
  
  // Rooms
  JOIN_TENANT: 'tenant:join',
  LEAVE_TENANT: 'tenant:leave',
  JOIN_BOOKING: 'booking:join',
  LEAVE_BOOKING: 'booking:leave',
  
  // Booking events
  BOOKING_CREATED: 'booking:created',
  BOOKING_UPDATED: 'booking:updated',
  BOOKING_CANCELLED: 'booking:cancelled',
  BOOKING_CONFIRMED: 'booking:confirmed',
  
  // Room availability
  ROOM_AVAILABILITY_CHANGED: 'room:availability-changed',
  
  // Notifications
  NOTIFICATION_NEW: 'notification:new',
  NOTIFICATION_READ: 'notification:read',
  
  // Resource events
  RESOURCE_BOOKED: 'resource:booked',
  RESOURCE_RELEASED: 'resource:released',
} as const;

export type SocketEvent = typeof SocketEvents[keyof typeof SocketEvents];

export interface BookingEventPayload {
  bookingId: string;
  roomId: string;
  startTime: string;
  endTime: string;
  status: string;
  userId: string;
}

export interface RoomAvailabilityPayload {
  roomId: string;
  date: string;
  availableSlots: Array<{ start: string; end: string }>;
}

export interface NotificationPayload {
  id: string;
  type: 'booking' | 'resource' | 'event' | 'system';
  title: string;
  message: string;
  userId: string;
  read: boolean;
  createdAt: string;
}