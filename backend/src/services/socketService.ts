import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '@config/index';
import type { JwtPayload } from '@middleware/authMiddleware';
import { SocketEvents, SocketEvent, BookingEventPayload, RoomAvailabilityPayload, NotificationPayload } from './socketEvents';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  tenantId?: string;
  userRole?: string;
}

const userSockets = new Map<string, Set<string>>(); // userId -> Set<socketId>
const tenantRooms = new Map<string, Set<string>>(); // tenantId -> Set<socketId>

let globalEmitters: ReturnType<typeof createEmitters> | null = null;

function createEmitters(io: Server) {
  return {
    toTenant: (tenantId: string, event: SocketEvent, data: unknown) => {
      io.to(`tenant:${tenantId}`).emit(event, data);
    },
    toUser: (userId: string, event: SocketEvent, data: unknown) => {
      const sockets = userSockets.get(userId);
      if (sockets) {
        sockets.forEach(socketId => io.to(socketId).emit(event, data));
      }
    },
    toBooking: (bookingId: string, event: SocketEvent, data: unknown) => {
      io.to(`booking:${bookingId}`).emit(event, data);
    },
    bookingCreated: (tenantId: string, payload: BookingEventPayload) => {
      globalEmitters?.toTenant(tenantId, SocketEvents.BOOKING_CREATED, payload);
    },
    bookingUpdated: (tenantId: string, payload: BookingEventPayload) => {
      globalEmitters?.toTenant(tenantId, SocketEvents.BOOKING_UPDATED, payload);
    },
    bookingCancelled: (tenantId: string, payload: BookingEventPayload) => {
      globalEmitters?.toTenant(tenantId, SocketEvents.BOOKING_CANCELLED, payload);
    },
    bookingConfirmed: (tenantId: string, payload: BookingEventPayload) => {
      globalEmitters?.toTenant(tenantId, SocketEvents.BOOKING_CONFIRMED, payload);
    },
    roomAvailabilityChanged: (tenantId: string, payload: RoomAvailabilityPayload) => {
      globalEmitters?.toTenant(tenantId, SocketEvents.ROOM_AVAILABILITY_CHANGED, payload);
    },
    notifyUser: (userId: string, payload: NotificationPayload) => {
      globalEmitters?.toUser(userId, SocketEvents.NOTIFICATION_NEW, payload);
    },
    notifyTenant: (tenantId: string, payload: NotificationPayload) => {
      globalEmitters?.toTenant(tenantId, SocketEvents.NOTIFICATION_NEW, payload);
    },
    resourceBooked: (tenantId: string, payload: { resourceId: string; bookingId: string; quantity: number }) => {
      globalEmitters?.toTenant(tenantId, SocketEvents.RESOURCE_BOOKED, payload);
    },
    resourceReleased: (tenantId: string, payload: { resourceId: string; bookingId: string; quantity: number }) => {
      globalEmitters?.toTenant(tenantId, SocketEvents.RESOURCE_RELEASED, payload);
    },
    notificationRead: (userId: string, payload: { notificationId: string }) => {
      globalEmitters?.toUser(userId, SocketEvents.NOTIFICATION_READ, payload);
    },
  };
}

export function createSocketServer(httpServer: HttpServer): HttpServer {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL!,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  globalEmitters = createEmitters(io);

  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const authToken =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7)
          : undefined);
      if (!authToken) {
        return next(new Error('Authentication required'));
      }
      const decoded = jwt.verify(authToken, config.jwtSecret) as JwtPayload;
      const userId = decoded.userId;
      const tenantId = decoded.organizationId;
      const userRole = decoded.role;
      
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

  return httpServer;
}

export function getSocketEmitters() {
  return globalEmitters || {
    toTenant: () => {},
    toUser: () => {},
    toBooking: () => {},
    bookingCreated: () => {},
    bookingUpdated: () => {},
    bookingCancelled: () => {},
    bookingConfirmed: () => {},
    roomAvailabilityChanged: () => {},
    notifyUser: () => {},
    notifyTenant: () => {},
    resourceBooked: () => {},
    resourceReleased: () => {},
    notificationRead: () => {},
  };
}