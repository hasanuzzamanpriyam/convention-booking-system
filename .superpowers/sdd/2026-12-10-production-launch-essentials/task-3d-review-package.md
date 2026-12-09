# Task 3d Review Package

## Plan File
C:\laragon\www\convention-booking-system\docs\superpowers\plans\2026-12-10-production-launch-essentials.md

## Task Brief
C:\laragon\www\convention-booking-system\.superpowers\sdd\2026-12-10-production-launch-essentials\task-3d-brief.md

## Implementer Report
C:\laragon\www\convention-booking-system\.superpowers\sdd\2026-12-10-production-launch-essentials\task-3d-report.md

## Commit Range
BASE: 9dc3ef4
HEAD: 5ac8948

## Git Diff --stat (relevant files)
 frontend/src/pages/HallsPage.tsx                   | 103 +++++-
 frontend/src/services/api.ts                       |  20 ++
 frontend/src/types/index.ts                        |   1 +
 3 files changed, 124 insertions(+)

## Git Diff -U10 (relevant files)
```diff
diff --git a/frontend/src/services/api.ts b/frontend/src/services/api.ts
index 14f593c..1ec0535 100644
--- a/frontend/src/services/api.ts
+++ b/frontend/src/services/api.ts
@@ -83,6 +83,26 @@ class ApiClient {
     });
     return response.data.data as { logo: string };
   }
+
+  async uploadHallPhotos(hallId: string, files: File[]) {
+    const formData = new FormData();
+    formData.append('hallId', hallId);
+    files.forEach((f) => formData.append('photos', f));
+    const response = await this.client.post<ApiResponse<{ photos: string[] }>>('/upload/hall-photos', formData, {
+      headers: { 'Content-Type': 'multipart/form-data' },
+    });
+    return response.data.data as { photos: string[] };
+  }
+
+  async deleteHallPhoto(hallId: string, photoIndex: number) {
+    const formData = new FormData();
+    formData.append('hallId', hallId);
+    const response = await this.client.delete<ApiResponse<{ photos: string[] }>>(`/upload/hall-photos/${photoIndex}`, {
+      data: formData,
+      headers: { 'Content-Type': 'multipart/form-data' },
+    });
+    return response.data.data as { photos: string[] };
+  }
 }
 
 export const api = new ApiClient();
```

```diff
diff --git a/frontend/src/types/index.ts b/frontend/src/types/index.ts
index 9ba2b55..da426a8 100644
--- a/frontend/src/types/index.ts
+++ b/frontend/src/types/index.ts
@@ -49,6 +49,7 @@ export interface Hall {
   capacity: number;
   basePrice: number;
   description?: string | null;
+  photos?: string[];
   createdAt?: string;
 }
```

```diff
diff --git a/frontend/src/pages/HallsPage.tsx b/frontend/src/pages/HallsPage.tsx
index dce1e23..b04dc11 100644
--- a/frontend/src/pages/HallsPage.tsx
+++ b/frontend/src/pages/HallsPage.tsx
@@ -1,6 +1,6 @@
-import { useState } from 'react';
+import { useState, useEffect } from 'react';
 import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
-import { Building2, Plus, Users, Trash2, Edit2, X } from 'lucide-react';
+import { Building2, Plus, Users, Trash2, Edit2, X, Upload, Image } from 'lucide-react';
 import toast from 'react-hot-toast';
 import { api } from '@services/api';
 import { Hall } from '@types';
@@ -21,11 +21,23 @@ export default function HallsPage() {
   const [description, setDescription] = useState('');
   const [parentHallId, setParentHallId] = useState('');
 
+  // Photo upload state per hall
+  const [hallPhotos, setHallPhotos] = useState<Record<string, { uploading: boolean; previews: string[] }>>({});
+
   const { data: halls = [], isLoading } = useQuery({
     queryKey: ['halls'],
     queryFn: () => api.get<Hall[]>('/halls'),
   });
 
+  // Initialize photo previews from halls data
+  useEffect(() => {
+    const initial: Record<string, { uploading: boolean; previews: string[] }> = {};
+    halls.forEach((h) => {
+      initial[h.id] = { uploading: false, previews: h.photos || [] };
+    });
+    setHallPhotos(initial);
+  }, [halls]);
+
   const saveMutation = useMutation({
     mutationFn: (payload: {
       name: string;
@@ -53,6 +65,47 @@ export default function HallsPage() {
     onError: (err: any) => toast.error(err?.message || 'Cannot delete hall with existing bookings'),
   });
 
+  // Photo upload handler for a specific hall
+  const handleHallPhotosUpload = async (hallId: string, e: React.ChangeEvent<HTMLInputElement>) => {
+    const files = Array.from(e.target.files || []);
+    if (files.length === 0) return;
+    if (files.some((f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type))) {
+      toast.error('Only JPEG, PNG, and WebP images are allowed');
+      return;
+    }
+    if (files.some((f) => f.size > 5 * 1024 * 1024)) {
+      toast.error('Each file must be less than 5MB');
+      return;
+    }
+
+    setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], uploading: true } }));
+
+    try {
+      const { photos } = await api.uploadHallPhotos(hallId, files);
+      setHallPhotos((prev) => ({ ...prev, [hallId]: { uploading: false, previews: photos } }));
+      toast.success(`${files.length} photo(s) uploaded`);
+      queryClient.invalidateQueries({ queryKey: ['halls'] });
+    } catch (err: any) {
+      toast.error(err?.message || 'Failed to upload photos');
+      setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], uploading: false } }));
+    } finally {
+      e.target.value = '';
+    }
+  };
+
+  // Delete photo handler
+  const handleDeletePhoto = async (hallId: string, photoIndex: number) => {
+    if (!confirm('Delete this photo?')) return;
+    try {
+      const { photos } = await api.deleteHallPhoto(hallId, photoIndex);
+      setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], previews: photos } }));
+      toast.success('Photo deleted');
+      queryClient.invalidateQueries({ queryKey: ['halls'] });
+    } catch (err: any) {
+      toast.error(err?.message || 'Failed to delete photo');
+    }
+  };
+
   const openCreate = () => {
     setEditingHall(null);
     setName('');
@@ -151,6 +204,52 @@ export default function HallsPage() {
                 {hall.description && (
                   <p className="text-xs text-slate-600 mt-3 line-clamp-2">{hall.description}</p>
                 )}
+
+                {/* Hall Photos Gallery */}
+                {isOwner && (
+                  <div className="mt-4">
+                    <label className="block text-xs font-semibold text-slate-700 mb-1">Hall Photos</label>
+                    <div className="flex items-center gap-2 mb-2">
+                      <input
+                        type="file"
+                        accept="image/jpeg,image/png,image/webp"
+                        multiple
+                        onChange={(e) => handleHallPhotosUpload(hall.id, e)}
+                        disabled={hallPhotos[hall.id]?.uploading}
+                        className="sr-only"
+                        id={`hall-photos-${hall.id}`}
+                      />
+                      <button
+                        type="button"
+                        onClick={() => document.getElementById(`hall-photos-${hall.id}`)?.click()}
+                        disabled={hallPhotos[hall.id]?.uploading}
+                        className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition disabled:opacity-50 flex items-center gap-1.5"
+                      >
+                        <Plus className="w-3.5 h-3.5" /> Add Photos
+                      </button>
+                      {hallPhotos[hall.id]?.uploading && <span className="text-xs text-[#009D85]">Uploading...</span>}
+                    </div>
+
+                    {hallPhotos[hall.id]?.previews.length > 0 && (
+                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
+                        {hallPhotos[hall.id].previews.map((photo, idx) => (
+                          <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-50 group">
+                            <img src={photo} alt={`Hall photo ${idx + 1}`} className="w-full h-full object-cover" />
+                            <button
+                              type="button"
+                              onClick={() => handleDeletePhoto(hall.id, idx)}
+                              className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
+                              title="Delete photo"
+                            >
+                              <X className="w-3.5 h-3.5" />
+                            </button>
+                          </div>
+                        ))}
+                      </div>
+                    )}
+                  </div>
+                )}
```

## Global Constraints (from plan)
- Frontend: React functional components, TypeScript, Tailwind CSS, react-hot-toast, TanStack Query
- Use existing patterns: api client, toast notifications, useMutation
- File validation: JPEG, PNG, WebP, max 5MB
- Follow existing UI style (colors, spacing, components)
- Multiple file upload per hall, gallery display with delete

## Task Requirements (from brief)
1. Add uploadHallPhotos and deleteHallPhoto methods to api.ts
2. Add photos field to Hall type in types/index.ts
3. Add photo upload state and handlers to HallsPage
4. Add photo gallery UI with upload button, grid display, delete buttons
5. Only show for OWNER role (isOwner)
6. Verify TypeScript compiles

## Implementer Report Summary
- Status: DONE
- Commits: 5ac8948
- Test: PASS (npm run build and npx tsc --noEmit both pass)
- Concerns: None