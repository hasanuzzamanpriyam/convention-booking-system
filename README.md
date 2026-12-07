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