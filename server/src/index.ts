import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { attachSignaling } from './lib/signaling';

const app = createApp();

async function main() {
  await prisma.$connect();
  console.log('Connected to PostgreSQL.');

  const server = app.listen(env.port, () => {
    console.log(`ZenSphere API listening on http://localhost:${env.port}`);
  });

  const signaling = attachSignaling(server);
  console.log('WebSocket signaling attached on /ws/signal');

  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received — shutting down gracefully…`);
    server.close(async () => {
      signaling.close();
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  // Safety net: a missed async wrap must never take the whole API down.
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled promise rejection:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('Uncaught exception:', err);
  });
}

main().catch(async (err) => {
  console.error('Failed to start server:', err);
  await prisma.$disconnect();
  process.exit(1);
});
