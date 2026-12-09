# Task 3c Brief: Frontend - OwnerSettingsPage Logo Upload

## Task Description
Add logo upload field to OwnerSettingsPage with drag & drop / click to upload, preview, and upload functionality.

## Files to Modify
- `frontend/src/services/api.ts` - add uploadOrgLogo method
- `frontend/src/pages/OwnerSettingsPage.tsx` - add logo upload UI

## Requirements (from plan)

### Step 1: Add upload method to api.ts
```typescript
// frontend/src/services/api.ts - add to ApiClient class

async uploadOrgLogo(file: File) {
  const formData = new FormData();
  formData.append('logo', file);
  const response = await this.client.post<ApiResponse<{ logo: string }>>('/upload/org-logo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.data as { logo: string };
}
```

### Step 2: Add logo upload to OwnerSettingsPage
```tsx
// frontend/src/pages/OwnerSettingsPage.tsx - add imports
import { Upload, Image, X } from 'lucide-react';
import { useState, useRef } from 'react';

// In component, add state:
const [logoPreview, setLogoPreview] = useState<string | null>(org?.logo || null);
const [logoUploading, setLogoUploading] = useState(false);
const logoInputRef = useRef<HTMLInputElement>(null);

// Add upload handler:
const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    toast.error('Only JPEG, PNG, and WebP images are allowed');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    toast.error('File size must be less than 5MB');
    return;
  }
  setLogoUploading(true);
  try {
    const { logo } = await api.uploadOrgLogo(file);
    setLogoPreview(logo);
    toast.success('Logo uploaded');
    queryClient.invalidateQueries({ queryKey: ['ownerOrganization'] });
  } catch (err: any) {
    toast.error(err?.message || 'Failed to upload logo');
  } finally {
    setLogoUploading(false);
    e.target.value = '';
  }
};

// In Organization Profile form, add after address field:
<div>
  <label className="block text-xs font-semibold text-slate-700 mb-1">Venue Logo</label>
  <div className="flex items-center gap-4">
    <div className="relative">
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleLogoUpload}
        disabled={logoUploading}
        className="sr-only"
        id="logo-upload"
        ref={logoInputRef}
      />
      <div className="w-24 h-24 rounded-lg border-2 border-dashed border-slate-300 flex items-center justify-center bg-slate-50 overflow-hidden relative">
        {logoPreview ? (
          <>
            <img src={logoPreview} alt="Logo preview" className="w-full h-full object-cover" />
            {!logoUploading && (
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="absolute inset-0 bg-black/50 flex items-center justify-center text-white opacity-0 hover:opacity-100 transition-opacity"
              >
                <Upload className="w-5 h-5" />
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => logoInputRef.current?.click()}
            disabled={logoUploading}
            className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500 hover:text-[#122B4C] transition"
          >
            <Upload className="w-8 h-8" />
            <span className="text-xs font-medium">Upload Logo</span>
          </button>
        )}
      </div>
    </div>
    <div className="text-sm text-slate-500 max-w-xs">
      <p>Recommended: 400x400px, JPEG/PNG/WebP, max 5MB</p>
      {logoUploading && <p className="text-[#009D85]">Uploading...</p>}
    </div>
  </div>
</div>
```

## Global Constraints
- Frontend: React functional components, TypeScript, Tailwind CSS, react-hot-toast, TanStack Query
- Use existing patterns: api client, toast notifications, useMutation
- File validation: JPEG, PNG, WebP, max 5MB
- Follow existing UI style (colors, spacing, components)

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-3c-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)