# Task 2d Brief: Frontend - AuthContext & API Updates

## Task Description
Update frontend AuthContext and API client with new password management methods.

## Files to Modify
- `frontend/src/services/api.ts` - add changePassword, forgotPassword, resetPassword methods
- `frontend/src/contexts/AuthContext.tsx` - add changePassword method to context

## Requirements (from plan)

### Step 1: Add new methods to api.ts
```typescript
// frontend/src/services/api.ts - add to ApiClient class

async changePassword(currentPassword: string, newPassword: string) {
  return this.post<{ message: string }>('/auth/change-password', { currentPassword, newPassword });
}

async forgotPassword(email: string) {
  return this.post<{ message: string }>('/auth/forgot-password', { email });
}

async resetPassword(token: string, password: string) {
  return this.post<{ message: string }>('/auth/reset-password', { token, password });
}
```

### Step 2: Add changePassword to AuthContext
```typescript
// frontend/src/contexts/AuthContext.tsx - update AuthContextType and AuthProvider

export interface AuthContextType {
  // ... existing fields ...
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

// Inside AuthProvider, add after logout:
const changePassword = async (currentPassword: string, newPassword: string) => {
  await api.changePassword(currentPassword, newPassword);
  // No token change needed - password change doesn't invalidate session
};

// Update Provider value:
value={{
  // ... existing ...
  changePassword,
}}
```

## Global Constraints
- Frontend: React functional components, TypeScript, TanStack Query
- Follow existing patterns in api.ts and AuthContext.tsx
- Use existing api.post method

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-2d-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)