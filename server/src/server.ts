import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { disconnectPrisma } from './db/prisma';
import { initRealtime } from './realtime';

async function main() {
  const app = createApp();
  const server = http.createServer(app);

  initRealtime(server);

  server.listen(env.port, () => {
    console.log(`\n  Smart Restaurant server listening on http://localhost:${env.port}`);
    console.log(`  Realtime (Socket.IO) ready`);
    console.log(`  Allowed client origins: ${env.clientOrigins.join(', ')}\n`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received, shutting down…`);
    server.close();
    await disconnectPrisma();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
