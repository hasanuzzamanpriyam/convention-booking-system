# Task 1.1: Initialize Monorepo Structure

## Task Context
This is the first task of the Convention Center Booking & Management SaaS implementation. It establishes the monorepo foundation with npm workspaces for backend and frontend packages.

## Requirements (verbatim from plan)

### Files to Create:
- `package.json` (root)
- `tsconfig.base.json` (root)
- `.gitignore` (root)
- `.env.example` (root)
- `README.md` (root)

### Root package.json:
```json
{
  "name": "convention-booking-system",
  "version": "1.0.0",
  "private": true,
  "workspaces": [
    "backend",
    "frontend"
  ],
  "scripts": {
    "dev": "concurrently \"npm run dev --workspace=backend\" \"npm run dev --workspace=frontend\"",
    "build": "npm run build --workspaces",
    "lint": "npm run lint --workspaces",
    "test": "npm run test --workspaces",
    "db:generate": "npm run db:generate --workspace=backend",
    "db:push": "npm run db:push --workspace=backend",
    "db:migrate": "npm run db:migrate --workspace=backend",
    "db:studio": "npm run db:studio --workspace=backend"
  },
  "devDependencies": {
    "concurrently": "^8.2.2"
  }
}
```

### tsconfig.base.json:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./*"]
    }
  }
}
```

### .gitignore:
```
node_modules/
dist/
build/
.env
.env.local
.env.*.local
*.log
.DS_Store
coverage/
.vercel
.turbo
*.tsbuildinfo
```

### .env.example:
```
# Backend
DATABASE_URL="mysql://user:password@localhost:3306/convention_booking"
BETTER_AUTH_SECRET="your-super-secret-key-min-32-chars"
BETTER_AUTH_URL="http://localhost:3000"
FRONTEND_URL="http://localhost:5173"
PORT=3000
NODE_ENV=development

# Frontend
VITE_API_URL="http://localhost:3000"
VITE_SOCKET_URL="http://localhost:3000"
```

### README.md:
```markdown
# Convention Center Booking & Management SaaS

Multi-tenant platform for convention centers to manage bookings, events, resources, and equipment.

## Quick Start

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your MySQL connection details

# Generate Prisma client
npm run db:generate

# Push schema to database
npm run db:push

# Start development servers
npm run dev
```

## Project Structure

```
convention-booking-system/
├── backend/          # Express + Prisma + Better Auth + Socket.io
├── frontend/         # React + Vite + Tailwind + FullCalendar
└── package.json      # Root workspace
```

## Tech Stack

- **Backend:** Node.js, Express, TypeScript, Prisma, MySQL, Better Auth, Socket.io
- **Frontend:** React, Vite, TypeScript, Tailwind CSS, FullCalendar, Lucide Icons, React Router
```

## Steps to Execute

1. Create all 5 files with exact content above
2. Run `npm install` at root
3. Run `git init` and initial commit
4. Verify no TypeScript errors

## Success Criteria
- All files created with exact content
- `npm install` succeeds
- `git init` and commit succeeds
- Monorepo structure ready for backend/frontend packages

## Report File
Write your full report to: `.superpowers/sdd/convention-booking-system/task-1.1-report.md`

## Global Constraints (from plan)
- All code must pass TypeScript strict mode
- Monorepo managed with npm workspaces
- Existing MySQL instance (connection via DATABASE_URL env var)