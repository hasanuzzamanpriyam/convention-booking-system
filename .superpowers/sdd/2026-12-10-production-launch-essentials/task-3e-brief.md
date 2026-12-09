# Task 3e Brief: Frontend - Public Venue Pages Display Hall Photos

## Task Description
Update PublicVenuesPage and PublicVenueDetailPage to display hall photos from the backend.

## Files to Modify
- `frontend/src/types/index.ts` - update PublicHall interface with photos
- `frontend/src/pages/PublicVenuesPage.tsx` - show first photo as thumbnail in venue cards
- `frontend/src/pages/PublicVenueDetailPage.tsx` - show photo gallery for each hall
- `backend/src/routes/publicRoutes.ts` - include photos in hall select for public routes

## Requirements (from plan)

### Step 1: Update types to include photos
```typescript
// frontend/src/types/index.ts - update PublicHall interface
export interface PublicHall {
  id: string;
  name: string;
  capacity: number;
  basePrice: number;
  description?: string | null;
  photos?: string[];  // <-- ADD
  dayAvailable?: boolean;
  nightAvailable?: boolean;
  isAvailable?: boolean;
}
```

### Step 2: Update PublicVenuesPage to show first photo as thumbnail
```tsx
// frontend/src/pages/PublicVenuesPage.tsx - in venue card render
// Replace the venue card header with photo thumbnail:
<div className="relative aspect-video overflow-hidden rounded-t-2xl bg-slate-100">
  {venue.halls[0]?.photos?.[0] ? (
    <img
      src={venue.halls[0].photos[0]}
      alt={venue.name}
      className="w-full h-full object-cover"
    />
  ) : (
    <div className="w-full h-full flex items-center justify-center text-slate-400">
      <Building2 className="w-12 h-12" />
    </div>
  )}
</div>
// Then the existing card content (name, address, etc.)
```

### Step 3: Update PublicVenueDetailPage to show photo gallery
```tsx
// frontend/src/pages/PublicVenueDetailPage.tsx - in hall availability section
// Add photo carousel/gallery for each hall:
{hall.photos && hall.photos.length > 0 && (
  <div className="mb-4">
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {hall.photos.map((photo, idx) => (
        <img
          key={idx}
          src={photo}
          alt={`${hall.name} photo ${idx + 1}`}
          className="w-full aspect-square object-cover rounded-lg border border-slate-200 cursor-pointer hover:opacity-90 transition"
        />
      ))}
    </div>
  </div>
)}
```

### Step 4: Ensure backend public routes include photos in response
```typescript
// backend/src/routes/publicRoutes.ts - in /public/venues and /public/venues/:slug/availability
// Add photos to hall select:
halls: {
  select: {
    id: true,
    name: true,
    capacity: true,
    basePrice: true,
    description: true,
    photos: true,  // <-- ADD
  },
  orderBy: { basePrice: 'asc' },
},
```

## Global Constraints
- Frontend: React functional components, TypeScript, Tailwind CSS
- Backend: Follow existing patterns in publicRoutes.ts
- Display photos on /venues and /venues/:slug pages
- Graceful fallback when no photos available

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-3e-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)