import { betterAuth as createBetterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { prisma } from '@config/database';
import { config } from '@config/index';

export const betterAuth = createBetterAuth({
  database: prismaAdapter(prisma, {
    provider: 'mysql',
  }),
  secret: config.betterAuthSecret,
  baseURL: config.betterAuthUrl,
  trustedOrigins: [config.frontendUrl],
  
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5 minutes
    },
  },

  user: {
    additionalFields: {
      tenantId: {
        type: 'string',
        required: true,
        input: false,
      },
      role: {
        type: 'string',
        required: true,
        defaultValue: 'STAFF',
        input: false,
      },
      avatarUrl: {
        type: 'string',
        required: false,
        input: true,
      },
    },
  },

  plugins: [],
});

export type Session = typeof betterAuth.$Infer.Session;

export interface ExtendedUser {
  id: string;
  tenantId: string;
  email: string;
  name: string | null;
  role: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}