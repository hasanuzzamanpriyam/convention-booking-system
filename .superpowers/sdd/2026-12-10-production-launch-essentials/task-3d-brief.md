# Task 3d Brief: Frontend - HallsPage Photo Upload

## Task Description
Add photo upload for each hall in HallsPage with multiple file upload, gallery display, and delete capability.

## Files to Modify
- `frontend/src/services/api.ts` - add uploadHallPhotos and deleteHallPhoto methods
- `frontend/src/pages/HallsPage.tsx` - add photo upload state and handlers, gallery UI

## Requirements (from plan)

### Step 1: Add upload methods to api.ts
```typescript
// frontend/src/services/api.ts - add to ApiClient class

async uploadHallPhotos(hallId: string, files: File[]) {
  const formData = new FormData();
  formData.append('hallId', hallId);
  files.forEach((f) => formData.append('photos', f));
  const response = await this.client.post<ApiResponse<{ photos: string[] }>>('/upload/hall-photos', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.data as { photos: string[] };
}

async deleteHallPhoto(hallId: string, photoIndex: number) {
  const formData = new FormData();
  formData.append('hallId', hallId);
  const response = await this.client.delete<ApiResponse<{ photos: string[] }>>(`/upload/hall-photos/${photoIndex}`, {
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.data as { photos: string[] };
}
```

### Step 2: Add photo upload state and handlers to HallsPage
```tsx
// frontend/src/pages/HallsPage.tsx - add imports
import { Upload, Image, Trash2, X, Plus } from 'lucide-react';
import { useState, useEffect } from 'react';

// Add state for photo uploads per hall:
const [hallPhotos, setHallPhotos] = useState<Record<string, { uploading: boolean; previews: string[] }>>({});

// Initialize from halls data:
useEffect(() => {
  const initial: Record<string, { uploading: boolean; previews: string[] }> = {};
  halls.forEach((h) => {
    initial[h.id] = { uploading: false, previews: h.photos || [] };
  });
  setHallPhotos(initial);
}, [halls]);

// Add upload handler for a specific hall:
const handleHallPhotosUpload = async (hallId: string, e: React.ChangeEvent<HTMLInputElement>) => {
  const files = Array.from(e.target.files || []);
  if (files.length === 0) return;
  if (files.some((f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type))) {
    toast.error('Only JPEG, PNG, and WebP images are allowed');
    return;
  }
  if (files.some((f) => f.size > 5 * 1024 * 1024)) {
    toast.error('Each file must be less than 5MB');
    return;
  }

  setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], uploading: true } }));

  try {
    const { photos } = await api.uploadHallPhotos(hallId, files);
    setHallPhotos((prev) => ({ ...prev, [hallId]: { uploading: false, previews: photos } }));
    toast.success(`${files.length} photo(s) uploaded`);
    queryClient.invalidateQueries({ queryKey: ['halls'] });
  } catch (err: any) {
    toast.error(err?.message || 'Failed to upload photos');
    setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], uploading: false } }));
  } finally {
    e.target.value = '';
  }
};

// Add delete handler:
const handleDeletePhoto = async (hallId: string, photoIndex: number) => {
  if (!confirm('Delete this photo?')) return;
  try {
    const { photos } = await api.deleteHallPhoto(hallId, photoIndex);
    setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], previews: photos } }));
    toast.success('Photo deleted');
    queryClient.invalidateQueries({ queryKey: ['halls'] });
  } catch (err: any) {
    toast.error(err?.message || 'Failed to delete photo');
  }
};
```

### Step 3: Add photo gallery UI in hall list/render
```tsx
// In the hall render section (where hall details are shown), add:
<div className="mt-4">
  <label className="block text-xs font-semibold text-slate-700 mb-1">Hall Photos</label>
  <div className="flex items-center gap-2 mb-2">
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      multiple
      onChange={(e) => handleHallPhotosUpload(hall.id, e)}
      disabled={hallPhotos[hall.id]?.uploading}
      className="sr-only"
      id={`hall-photos-${hall.id}`}
    />
    <button
      type="button"
      onClick={() => document.getElementById(`hall-photos-${hall.id}`)?.click()}
      disabled={hallPhotos[hall.id]?.uploading}
      className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition disabled:opacity-50 flex items-center gap-1.5"
    >
      <Plus className="w-3.5 h-3.5" /> Add Photos
    </button>
    {hallPhotos[hall.id]?.uploading && <span className="text-xs text-[#009D85]">Uploading...</span>}
  </div>

  {hallPhotos[hall.id]?.previews.length > 0 && (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {hallPhotos[hall.id].previews.map((photo, idx) => (
        <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-50 group">
          <img src={photo} alt={`Hall photo ${idx + 1}`} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => handleDeletePhoto(hall.id, idx)}
            className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
            title="Delete photo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  )}
</div>
```

## Global Constraints
- Frontend: React functional components, TypeScript, Tailwind CSS, react-hot-toast, TanStack Query
- Use existing patterns: api client, toast notifications, useMutation
- File validation: JPEG, PNG, WebP, max 5MB
- Follow existing UI style (colors, spacing, components)
- Multiple file upload per hall, gallery display with delete

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-3d-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)