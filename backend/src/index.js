import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { User } from './models/User.js';
import { seedDemoData } from './seed/demoData.js';
import { startExpiryJob } from './services/listingStatus.js';

async function main() {
  await connectDatabase();

  if (!env.isProduction && env.seedDemoData && (await User.estimatedDocumentCount()) === 0) {
    await seedDemoData();
    console.log('[seed] empty database - loaded demo accounts (password: spareplate123)');
  }

  startExpiryJob();
  const server = createApp().listen(env.port, () => console.log(`[api] listening on http://localhost:${env.port}`));

  const shutdown = async () => {
    server.close();
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[api] failed to start', err);
  process.exit(1);
});
