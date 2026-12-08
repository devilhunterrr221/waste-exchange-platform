import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from './env.js';

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.data/db');
let embedded = null;

/**
 * Connects to MONGO_URI when provided. In development without a URI, starts an embedded
 * MongoDB that persists to backend/.data so the app runs without any local install.
 */
export async function connectDatabase({ uri = env.mongoUri, ephemeral = false } = {}) {
  let connectionUri = uri;

  if (!connectionUri) {
    if (env.isProduction) throw new Error('MONGO_URI must be set in production');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const instance = ephemeral ? {} : { dbPath: dataDir, storageEngine: 'wiredTiger' };
    if (!ephemeral) fs.mkdirSync(dataDir, { recursive: true });
    embedded = await MongoMemoryServer.create({ instance });
    connectionUri = embedded.getUri('spareplate');
    if (!ephemeral) console.log(`[db] embedded MongoDB running (data in ${dataDir})`);
  }

  await mongoose.connect(connectionUri);
  if (uri && !ephemeral) {
    // Never log credentials: only the host and database.
    const { host, name } = mongoose.connection;
    console.log(`[db] connected to ${host.endsWith('.mongodb.net') ? 'MongoDB Atlas' : 'MongoDB'} at ${host}, database "${name}"`);
  }
  return mongoose.connection;
}

export async function disconnectDatabase() {
  // Stopping the embedded server terminates mongod outright, so flush recent writes to disk first.
  if (embedded && mongoose.connection.readyState === 1) {
    await mongoose.connection.db.admin().command({ fsync: 1 });
  }
  await mongoose.disconnect();
  if (embedded) {
    await embedded.stop();
    embedded = null;
  }
}
