# Task 1.4: Backend - Tenant Middleware & Multi-tenancy

## Task Context
This is Task 1.4 of the Convention Center Booking & Management SaaS implementation. It creates the tenant middleware for multi-tenancy and the Prisma schema with all models.

## Requirements (verbatim from plan)

### Files to Create:
- `backend/src/middleware/tenantMiddleware.ts`
- `backend/src/middleware/authMiddleware.ts`
- `backend/prisma/schema.prisma` (initial)

### backend/prisma/schema.prisma:
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

model Tenant {
  id        String   @id @default(cuid())
  name      String
  slug      String   @unique
  domain    String?  @unique
  settings  Json     @default("{}")
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  users     User[]
  rooms     Room[]
  bookings  Booking[]
  events    Event[]
  resources Resource[]
  invoices  Invoice[]

  @@index([slug])
  @@index([domain])
}

model User {
  id            String   @id @default(cuid())
  tenantId      String
  email         String
  name          String?
  role          Role     @default(STAFF)
  avatarUrl     String?
  emailVerified Boolean  @default(false)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  bookings      Booking[]

  @@unique([tenantId, email])
  @@index([tenantId])
  @@index([email])
}

enum Role {
  ADMIN
  MANAGER
  STAFF
  VIEWER
}

model Room {
  id          String   @id @default(cuid())
  tenantId    String
  name        String
  description String?
  capacity    Int
  floor       Int?
  roomType    RoomType @default(MEETING_ROOM)
  amenities   Json     @default("[]")
  basePrice   Decimal  @default(0)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant      Tenant     @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  bookings    Booking[]

  @@index([tenantId])
  @@index([tenantId, isActive])
}

enum RoomType {
  MEETING_ROOM
  BALLROOM
  CONFERENCE_HALL
  BREAKOUT_ROOM
  EXHIBITION_HALL
  OTHER
}

model Booking {
  id          String       @id @default(cuid())
  tenantId    String
  roomId      String
  userId      String
  title       String
  description String?
  startTime   DateTime
  endTime     DateTime
  status      BookingStatus @default(PENDING)
  totalAmount Decimal      @default(0)
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  tenant      Tenant       @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  room        Room         @relation(fields: [roomId], references: [id], onDelete: Restrict)
  user        User         @relation(fields: [userId], references: [id], onDelete: Restrict)
  event       Event?
  resources   BookingResource[]
  invoice     Invoice?

  @@index([tenantId])
  @@index([tenantId, status])
  @@index([roomId, startTime, endTime])
  @@index([userId])
}

enum BookingStatus {
  PENDING
  CONFIRMED
  CANCELLED
  COMPLETED
}

model Event {
  id          String   @id @default(cuid())
  tenantId    String
  bookingId   String   @unique
  name        String
  description String?
  startDate   DateTime
  endDate     DateTime
  timezone    String   @default("UTC")
  status      EventStatus @default(DRAFT)
  settings    Json     @default("{}")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant      Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  booking     Booking        @relation(fields: [bookingId], references: [id], onDelete: Cascade)
  agenda      EventAgenda[]
  speakers    EventSpeaker[]
  attendees   Attendee[]

  @@index([tenantId])
  @@index([tenantId, status])
}

enum EventStatus {
  DRAFT
  PUBLISHED
  ONGOING
  COMPLETED
  CANCELLED
}

model EventAgenda {
  id          String   @id @default(cuid())
  eventId     String
  title       String
  description String?
  startTime   DateTime
  endTime     DateTime
  location    String?
  speakerId   String?
  track       String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  event       Event    @relation(fields: [eventId], references: [id], onDelete: Cascade)
  speaker     Speaker? @relation(fields: [speakerId], references: [id], onDelete: SetNull)

  @@index([eventId])
  @@index([eventId, startTime])
}

model Speaker {
  id          String   @id @default(cuid())
  tenantId    String
  name        String
  email       String?
  bio         String?
  avatarUrl   String?
  socialLinks Json     @default("{}")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant      Tenant           @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  agendaItems EventAgenda[]

  @@index([tenantId])
}

model Attendee {
  id            String   @id @default(cuid())
  eventId       String
  firstName     String
  lastName      String
  email         String
  company       String?
  ticketType    String?
  checkedIn     Boolean  @default(false)
  checkedInAt   DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  event         Event    @relation(fields: [eventId], references: [id], onDelete: Cascade)

  @@unique([eventId, email])
  @@index([eventId])
  @@index([eventId, checkedIn])
}

model Resource {
  id            String        @id @default(cuid())
  tenantId      String
  name          String
  description   String?
  category      ResourceCategory
  quantity      Int           @default(1)
  pricePerUnit  Decimal       @default(0)
  isActive      Boolean       @default(true)
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt

  tenant        Tenant              @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  bookings      BookingResource[]

  @@index([tenantId])
  @@index([tenantId, category])
  @@index([tenantId, isActive])
}

enum ResourceCategory {
  AV
  CATERING
  FURNITURE
  DECOR
  OTHER
}

model BookingResource {
  id           String   @id @default(cuid())
  bookingId    String
  resourceId   String
  quantity     Int
  unitPrice    Decimal
  totalPrice   Decimal
  createdAt    DateTime @default(now())

  booking      Booking   @relation(fields: [bookingId], references: [id], onDelete: Cascade)
  resource     Resource  @relation(fields: [resourceId], references: [id], onDelete: Restrict)

  @@unique([bookingId, resourceId])
  @@index([bookingId])
  @@index([resourceId])
}

model Invoice {
  id            String       @id @default(cuid())
  tenantId      String
  bookingId     String       @unique
  invoiceNumber String       @unique
  status        InvoiceStatus @default(DRAFT)
  items         Json         @default("[]")
  subtotal      Decimal      @default(0)
  tax           Decimal      @default(0)
  total         Decimal      @default(0)
  dueDate       DateTime
  paidAt        DateTime?
  createdAt     DateTime     @default(now())
  updatedAt     DateTime     @updatedAt

  tenant        Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  booking       Booking     @relation(fields: [bookingId], references: [id], onDelete: Cascade)

  @@index([tenantId])
  @@index([tenantId, status])
  @@index([bookingId])
}

enum InvoiceStatus {
  DRAFT
  SENT
  PAID
  OVERDUE
  CANCELLED
}
```

### backend/src/middleware/tenantMiddleware.ts:
```typescript
import { Request, Response, NextFunction } from 'express';
import { prisma } from '@config/database';
import { ApiError } from '@utils/apiError';

declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
    }
  }
}

interface TenantContext {
  id: string;
  slug: string;
  name: string;
  domain?: string | null;
}

export async function tenantMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (req.path.startsWith('/api/health') || req.path.startsWith('/api/auth')) {
    return next();
  }

  const tenantId = req.headers['x-tenant-id'] as string | undefined;
  const subdomain = req.hostname.split('.')[0];

  let tenant: TenantContext | null = null;

  if (tenantId) {
    tenant = await resolveTenantById(tenantId);
  } else if (subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'localhost') {
    tenant = await resolveTenantBySlug(subdomain);
  }

  if (!tenant) {
    throw ApiError.unauthorized('TENANT_NOT_FOUND', 'Unable to resolve tenant. Provide x-tenant-id header or use tenant subdomain.');
  }

  req.tenant = tenant;
  next();
}

async function resolveTenantById(id: string): Promise<TenantContext | null> {
  const tenant = await prisma.tenant.findUnique({
    where: { id },
    select: { id: true, slug: true, name: true, domain: true },
  });
  return tenant ? { id: tenant.id, slug: tenant.slug, name: tenant.name, domain: tenant.domain } : null;
}

async function resolveTenantBySlug(slug: string): Promise<TenantContext | null> {
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true, slug: true, name: true, domain: true },
  });
  return tenant ? { id: tenant.id, slug: tenant.slug, name: tenant.name, domain: tenant.domain } : null;
}
```

### backend/src/middleware/authMiddleware.ts:
```typescript
import { Request, Response, NextFunction } from 'express';
import { betterAuth } from '@config/auth';
import { ApiError } from '@utils/apiError';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      session?: AuthSession;
    }
  }
}

interface AuthUser {
  id: string;
  tenantId: string;
  email: string;
  name: string | null;
  role: string;
  avatarUrl: string | null;
}

interface AuthSession {
  id: string;
  userId: string;
  expiresAt: Date;
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const session = await betterAuth.api.getSession({ headers: req.headers });
  
  if (!session) {
    throw ApiError.unauthorized('UNAUTHENTICATED', 'Authentication required');
  }

  req.user = {
    id: session.user.id,
    tenantId: session.user.tenantId,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    avatarUrl: session.user.avatarUrl,
  };
  req.session = {
    id: session.session.id,
    userId: session.user.id,
    expiresAt: new Date(session.session.expiresAt),
  };

  if (req.tenant && req.user.tenantId !== req.tenant.id) {
    throw ApiError.forbidden('TENANT_MISMATCH', 'User does not belong to this tenant');
  }

  next();
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden('INSUFFICIENT_PERMISSIONS', 'Insufficient permissions for this action');
    }
    next();
  };
}
```

## Steps to Execute

1. Create all 3 files with exact content above (note: some files may already exist from Task 1.2 - verify and update if needed)
2. Run `cd backend && npm run db:generate` to generate Prisma client
3. Run `cd backend && npm run build` to verify TypeScript compilation
4. Commit changes

## Success Criteria
- All files created/updated with exact content
- `npm run db:generate` succeeds
- `npm run build` succeeds (TypeScript compiles without errors)
- Multi-tenancy middleware and Prisma schema ready for use

## Report File
Write your full report to: `.superpowers/sdd/convention-booking-system/task-1.4-report.md`

## Global Constraints (from plan)
- All code must pass TypeScript strict mode
- Multi-tenant isolation enforced at query level via Prisma middleware
- Better Auth for all authentication (email/password, sessions)
- RESTful API design with consistent error responses

## Interfaces from Earlier Tasks
- Task 1.2: Backend structure with @utils/, @middleware/, @config/ path aliases
- Task 1.2: Prisma client available at @config/database
- Task 1.2: Better Auth configured at @config/auth (exported as `auth`)
- Task 1.3: ApiError class available at @utils/apiError