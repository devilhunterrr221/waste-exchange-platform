const isProduction = process.env.NODE_ENV === 'production';

const jwtSecret = process.env.JWT_SECRET || (isProduction ? null : 'dev-only-insecure-secret-change-me');
if (!jwtSecret) {
  throw new Error('JWT_SECRET must be set in production');
}

export const env = Object.freeze({
  isProduction,
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // Comma-separated list of frontend origins allowed to call the API from a browser.
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  // Demo data is loaded automatically into an empty development database.
  seedDemoData: process.env.SEED_DEMO_DATA !== 'false',
});
