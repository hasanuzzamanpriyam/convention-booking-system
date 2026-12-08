import { createApp } from './app';
import { config, validateConfig } from '@config/index';
import { connectDatabase, disconnectDatabase } from '@config/database';
import { createSocketServer } from '@services/socketService';
import { createServer } from 'http';

async function startServer(): Promise<void> {
  validateConfig();
  await connectDatabase();

  const app = createApp();
  const httpServer = createServer(app);
  createSocketServer(httpServer);
  (global as any).socketIO = httpServer;

  httpServer.listen(config.port, '0.0.0.0', () => {
    console.log(`🚀 Server running on http://localhost:${config.port}`);
    console.log(`📊 Environment: ${config.nodeEnv}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`${signal} received, shutting down gracefully...`);
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch(console.error);