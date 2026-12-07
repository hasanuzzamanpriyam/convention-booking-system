# Task 1.6: Backend - Socket.io Real-time Service

## Task Context
This is Task 1.6 of the Convention Center Booking & Management SaaS implementation. It creates the Socket.io real-time service with tenant/user rooms and event emission helpers.

## Requirements (verbatim from plan)

### Files to Create:
- `backend/src/services/socketService.ts`
- `backend/src/services/socketEvents.ts`

### backend/src/services/socketEvents.ts:
```typescript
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
```

### backend/src/services/socketService.ts:
```typescript
import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { betterAuth } from '@config/auth';
import { SocketEvents, BookingEventPayload, RoomAvailabilityPayload, NotificationPayload } from './socketEvents';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  tenantId?: string;
  userRole?: string;
}

const userSockets = new Map<string, Set<string>>(); // userId -> Set<socketId>
const tenantRooms = new Map<string, Set<string>>(); // tenantId -> Set<socketId>

export function createSocketServer(httpServer: HttpServer): HttpServer {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL!,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const session = await betterAuth.api.getSession({ headers: socket.handshake.headers });
      if (!session) {
        return next(new Error('Authentication required'));
      }
      const userId = session.user.id;
      const tenantId = session.user.tenantId;
      const userRole = session.user.role;
      
      if (!userId || !tenantId) {
        return next(new Error('Invalid session'));
      }
      
      socket.userId = userId;
      socket.tenantId = tenantId;
      socket.userRole = userRole;
      
      // Track user sockets
      if (!userSockets.has(userId)) {
        userSockets.set(userId, new Set());
      }
      userSockets.get(userId)!.add(socket.id);
      
      // Auto-join tenant room
      socket.join(`tenant:${tenantId}`);
      if (!tenantRooms.has(tenantId)) {
        tenantRooms.set(tenantId, new Set());
      }
      tenantRooms.get(tenantId)!.add(socket.id);
      
      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`Socket connected: ${socket.id} (user: ${socket.userId}, tenant: ${socket.tenantId})`);

    socket.on(SocketEvents.JOIN_BOOKING, (bookingId: string) => {
      socket.join(`booking:${bookingId}`);
    });

    socket.on(SocketEvents.LEAVE_BOOKING, (bookingId: string) => {
      socket.leave(`booking:${bookingId}`);
    });

    socket.on(SocketEvents.DISCONNECT, () => {
      cleanupSocket(socket);
    });
  });

  function cleanupSocket(socket: AuthenticatedSocket): void {
    if (socket.userId) {
      const userSocketSet = userSockets.get(socket.userId);
      if (userSocketSet) {
        userSocketSet.delete(socket.id);
        if (userSocketSet.size === 0) {
          userSockets.delete(socket.userId);
        }
      }
    }
    if (socket.tenantId) {
      const tenantSocketSet = tenantRooms.get(socket.tenantId);
      if (tenantSocketSet) {
        tenantSocketSet.delete(socket.id);
        if (tenantSocketSet.size === 0) {
          tenantRooms.delete(socket.tenantId);
        }
      }
    }
    console.log(`Socket disconnected: ${socket.id}`);
  }

  // Event emission helpers
  const emitters = {
    toTenant: (tenantId: string, event: string, data: unknown) => {
      io.to(`tenant:${tenantId}`).emit(event, data);
    },
    toUser: (userId: string, event: string, data: unknown) => {
      const sockets = userSockets.get(userId);
      if (sockets) {
        sockets.forEach(socketId => io.to(socketId).emit(event, data));
      }
    },
    toBooking: (bookingId: string, event: string, data: unknown) => {
      io.to(`booking:${bookingId}`).emit(event, data);
    },
    bookingCreated: (tenantId: string, payload: BookingEventPayload) => {
      emitters.toTenant(tenantId, SocketEvents.BOOKING_CREATED, payload);
    },
    bookingUpdated: (tenantId: string, payload: BookingEventPayload) => {
      emitters.toTenant(tenantId, SocketEvents.BOOKING_UPDATED, payload);
    },
    bookingCancelled: (tenantId: string, payload: BookingEventPayload) => {
      emitters.toTenant(tenantId, SocketEvents.BOOKING_CANCELLED, payload);
    },
    roomAvailabilityChanged: (tenantId: string, payload: RoomAvailabilityPayload) => {
      emitters.toTenant(tenantId, SocketEvents.ROOM_AVAILABILITY_CHANGED, payload);
    },
    notifyUser: (userId: string, payload: NotificationPayload) => {
      emitters.toUser(userId, SocketEvents.NOTIFICATION_NEW, payload);
    },
    notifyTenant: (tenantId: string, payload: NotificationPayload) => {
      emitters.toTenant(tenantId, SocketEvents.NOTIFICATION_NEW, payload),
    },
  };

  // Attach emitters to io for access in other modules
  (io as any).emitters = emitters;

  return httpServer;
}

export function getSocketEmitters() {
  const io = (global as any).socketIO;
  return io?.emitters || {
    toTenant: () => {},
    toUser: () => {},
    toBooking: () => {},
    bookingCreated: () => {},
    bookingUpdated: () => {},
    bookingCancelled: () => {},
    roomAvailabilityChanged: () => {},
    notifyUser: () => {},
    notifyTenant: () => {},
  };
}
```

## Steps to Execute

1. Create both files with exact content above (note: files may already exist from Task 1.2 - verify and update if needed)
2. Run `cd backend && npm run build` to verify TypeScript compilation
3. Commit changes

## Success Criteria
- All files created/updated with exact content
- `npm run build` succeeds (TypeScript compiles without errors)
- Socket.io server with authentication, tenant/user rooms, and event emitters

## Report File
Write your full report to: `.superpowers/sdd/convention-booking-system/task-1.6-report.md`

## Global Constraints (from plan)
- All code must pass TypeScript strict mode
- Real-time via Socket.io with JWT auth handshake
- Multi-tenant isolation enforced at query level via Prisma middleware

## Interfaces from Earlier Tasks
- Task 1.2: Backend structure with @utils/, @middleware/, @config/, @services/ path aliases
- Task 1.4: betterAuth export from @config/auth
- Task 1.4: authMiddleware from @middleware/authMiddleware
- Task 1.5: Better Auth configured with Prisma adapter