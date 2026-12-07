import { Application } from 'express';
import { createServer, Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import { config } from '@config/index';

export function createSocketServer(app: Application): HttpServer {
  const httpServer = createServer(app);
  const io = new SocketServer(httpServer, {
    cors: {
      origin: config.corsOrigin,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id}`);

    socket.on('disconnect', () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });

  return httpServer;
}

export function getIO(): SocketServer | null {
  return null;
}