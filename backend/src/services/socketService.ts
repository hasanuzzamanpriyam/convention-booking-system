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
      emitters.toTenant(tenantId, SocketEvents.NOTIFICATION_NEW, payload);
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