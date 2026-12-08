import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { DEMO_PASSWORD, seedDemoData } from './demoData.js';

try {
  await connectDatabase();
  const { users, listings, couriers } = await seedDemoData();
  console.log(
    `[seed] loaded ${users} accounts, ${couriers} couriers and ${listings} batches. Password for every account: ${DEMO_PASSWORD}`,
  );
} catch (err) {
  console.error('[seed] failed', err);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
