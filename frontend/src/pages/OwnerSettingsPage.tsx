import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, UserPlus, Trash2, Wallet, ExternalLink, Upload, Image, X, MapPin, Hash, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@services/api';
import { Organization } from '@types';

interface ManagerUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

interface FinancialReport {
  totalBookings: number;
  totalBilled: number;
  totalDiscount: number;
  netBilled: number;
  totalCollected: number;
  totalDue: number;
  byMethod: {
    CASH: number;
    BKASH: number;
    BANK: number;
  };
}

export default function OwnerSettingsPage() {
  const queryClient = useQueryClient();

  // Org profile state
  const { data: org } = useQuery({
    queryKey: ['ownerOrganization'],
    queryFn: () => api.get<Organization & { slug: string }>('/organization'),
  });

  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgPhone, setOrgPhone] = useState('');
  const [orgAddress, setOrgAddress] = useState('');
  const [orgCity, setOrgCity] = useState('');
  const [orgDescription, setOrgDescription] = useState('');
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (org) {
      setOrgName(org.name || '');
      setOrgSlug(org.slug || '');
      setOrgPhone(org.phone || '');
      setOrgAddress(org.address || '');
      setOrgCity(org.city || '');
      setOrgDescription(org.description || '');
      setLogoPreview(org.logo || null);
    }
  }, [org]);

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
      // Invalidate public venues cache so logo changes appear on /venues immediately
      queryClient.invalidateQueries({ queryKey: ['publicVenuesSearch'] });
      queryClient.invalidateQueries({ queryKey: ['publicVenueAvailability'] });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload logo');
    } finally {
      setLogoUploading(false);
      e.target.value = '';
    }
  };

  const updateOrgMutation = useMutation({
    mutationFn: (payload: { name: string; slug: string; phone: string; address: string; city: string; description: string }) =>
      api.patch<Organization>('/organization', payload),
    onSuccess: () => {
      toast.success('Organization profile updated');
      queryClient.invalidateQueries({ queryKey: ['ownerOrganization'] });
      // Also invalidate public venues cache so changes appear on /venues immediately
      queryClient.invalidateQueries({ queryKey: ['publicVenuesSearch'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to update organization'),
  });

  // Managers state
  const { data: managers = [] } = useQuery({
    queryKey: ['ownerManagers'],
    queryFn: () => api.get<ManagerUser[]>('/users/managers'),
  });

  const [mgrName, setMgrName] = useState('');
  const [mgrEmail, setMgrEmail] = useState('');
  const [mgrPassword, setMgrPassword] = useState('');

  const createManagerMutation = useMutation({
    mutationFn: (payload: { name: string; email: string; password: string }) =>
      api.post<ManagerUser>('/users/managers', payload),
    onSuccess: () => {
      toast.success('Manager account created');
      setMgrName('');
      setMgrEmail('');
      setMgrPassword('');
      queryClient.invalidateQueries({ queryKey: ['ownerManagers'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to create manager'),
  });

  const deleteManagerMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/users/managers/${id}`),
    onSuccess: () => {
      toast.success('Manager removed');
      queryClient.invalidateQueries({ queryKey: ['ownerManagers'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to remove manager'),
  });

  // Financial Report
  const { data: report } = useQuery({
    queryKey: ['ownerFinancialReport'],
    queryFn: () => api.get<FinancialReport>('/bookings/reports/financial'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#122B4C]">Team, Organization & Financial Report</h1>
        <p className="text-sm text-slate-500">
          Owner-only controls for venue profile, manager accounts, and revenue breakdown.
        </p>
      </div>

      {/* Financial Report */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Wallet className="w-5 h-5 text-[#009D85]" />
          <h2 className="text-base font-bold text-[#122B4C]">Financial & Payment Report</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Net Billed ({report?.totalBookings ?? 0} bookings)</p>
            <p className="text-lg font-bold text-[#122B4C]">৳{(report?.netBilled ?? 0).toLocaleString()}</p>
          </div>
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200">
            <p className="text-xs text-emerald-700">Total Collected</p>
            <p className="text-lg font-bold text-[#009D85]">
              ৳{(report?.totalCollected ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200">
            <p className="text-xs text-red-700">Total Due</p>
            <p className="text-lg font-bold text-red-700">৳{(report?.totalDue ?? 0).toLocaleString()}</p>
          </div>
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs space-y-1">
            <p className="font-bold text-[#122B4C]">By Payment Method</p>
            <p>CASH: ৳{(report?.byMethod?.CASH ?? 0).toLocaleString()}</p>
            <p>bKash: ৳{(report?.byMethod?.BKASH ?? 0).toLocaleString()}</p>
            <p>BANK: ৳{(report?.byMethod?.BANK ?? 0).toLocaleString()}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Organization Profile */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateOrgMutation.mutate({ name: orgName, slug: orgSlug, phone: orgPhone, address: orgAddress, city: orgCity, description: orgDescription });
          }}
          className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#122B4C]" />
              <h2 className="text-base font-bold text-[#122B4C]">Organization Profile</h2>
            </div>
            {org?.slug && (
              <a
                href={`/venues/${org.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#009D85] hover:underline"
              >
                Public Page <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Venue Name</label>
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Public URL Slug</label>
            <div className="flex items-center gap-2">
              <span className="text-slate-500 text-sm px-3 py-2 bg-slate-100 rounded-l-lg border border-slate-300 border-r-0">/venues/</span>
              <input
                type="text"
                required
                value={orgSlug}
                onChange={(e) => setOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                className="w-full px-3 py-2 border border-slate-300 rounded-r-lg text-sm focus:rounded-lg"
                placeholder="e.g., royal-bengal-convention-center"
                maxLength={100}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">Lowercase letters, numbers, and hyphens only. Used in public venue URL.</p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">City / Area</label>
            <input
              type="text"
              value={orgCity}
              onChange={(e) => setOrgCity(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              placeholder="e.g., Dhaka, Banani"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={orgPhone}
              onChange={(e) => setOrgPhone(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              type="text"
              value={orgAddress}
              onChange={(e) => setOrgAddress(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              placeholder="Full street address"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              value={orgDescription}
              onChange={(e) => setOrgDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              placeholder="Describe your venue, amenities, nearby landmarks..."
            />
          </div>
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
          <button
            type="submit"
            disabled={updateOrgMutation.isPending}
            className="px-4 py-2 rounded-lg bg-[#122B4C] hover:bg-[#0d2038] text-white text-sm font-semibold transition"
          >
            {updateOrgMutation.isPending ? 'Saving...' : 'Update Profile'}
          </button>
        </form>

        {/* Manager Accounts */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#009D85]" />
            <h2 className="text-base font-bold text-[#122B4C]">Manager Accounts</h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              createManagerMutation.mutate({
                name: mgrName,
                email: mgrEmail,
                password: mgrPassword,
              });
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            <input
              type="text"
              required
              value={mgrName}
              onChange={(e) => setMgrName(e.target.value)}
              placeholder="Manager Name"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="email"
              required
              value={mgrEmail}
              onChange={(e) => setMgrEmail(e.target.value)}
              placeholder="Email"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="password"
              required
              minLength={6}
              value={mgrPassword}
              onChange={(e) => setMgrPassword(e.target.value)}
              placeholder="Password (6+)"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              disabled={createManagerMutation.isPending}
              className="sm:col-span-3 py-2 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold transition"
            >
              {createManagerMutation.isPending ? 'Creating...' : 'Create Manager Account'}
            </button>
          </form>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {managers.length === 0 ? (
              <p className="p-4 text-xs text-slate-500 text-center">No managers added yet.</p>
            ) : (
              managers.map((m) => (
                <div key={m.id} className="p-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-[#122B4C]">{m.name}</p>
                    <p className="text-xs text-slate-500">{m.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Remove manager ${m.name}?`)) {
                        deleteManagerMutation.mutate(m.id);
                      }
                    }}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
