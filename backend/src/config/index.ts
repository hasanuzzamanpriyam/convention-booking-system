import dotenv from 'dotenv';
dotenv.config();

function parseCorsOrigins(origin: string | undefined): string[] {
  if (!origin) return [];
  return origin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGINS);

if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required in production environment');
  }
  if (corsOrigins.length === 0) {
    throw new Error('CORS_ORIGINS is required in production environment (comma-separated list)');
  }
}

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL!,
  jwtSecret: process.env.JWT_SECRET || process.env.BETTER_AUTH_SECRET || 'convention-booking-dev-jwt-secret-change-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  corsOrigin: corsOrigins.length > 0 ? corsOrigins : process.env.FRONTEND_URL || 'http://localhost:5173',
} as const;

export function validateConfig(): void {
  const required = ['DATABASE_URL'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}