import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Utensils, Plus, Edit2, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@services/api';
import { EventPackage } from '@types';
import { useAuth } from '@hooks/useAuth';

export default function PackagesPage() {
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';
  const queryClient = useQueryClient();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<EventPackage | null>(null);
  const [name, setName] = useState('');
  const [baseHallFee, setBaseHallFee] = useState(100000);
  const [pricePerPlate, setPricePerPlate] = useState(850);
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const { data: packages = [], isLoading } = useQuery({
    queryKey: ['packages'],
    queryFn: () => api.get<EventPackage[]>('/packages'),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      editingPkg
        ? api.put<EventPackage>(`/packages/${editingPkg.id}`, payload)
        : api.post<EventPackage>('/packages', payload),
    onSuccess: () => {
      toast.success(editingPkg ? 'Package updated' : 'Package created');
      queryClient.invalidateQueries({ queryKey: ['packages'] });
      setIsModalOpen(false);
      setEditingPkg(null);
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to save package'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/packages/${id}`),
    onSuccess: () => {
      toast.success('Package deleted');
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to delete package'),
  });

  const openCreate = () => {
    setEditingPkg(null);
    setName('');
    setBaseHallFee(100000);
    setPricePerPlate(850);
    setDescription('');
    setIsActive(true);
    setIsModalOpen(true);
  };

  const openEdit = (pkg: EventPackage) => {
    setEditingPkg(pkg);
    setName(pkg.name);
    setBaseHallFee(Number(pkg.baseHallFee));
    setPricePerPlate(Number(pkg.pricePerPlate));
    setDescription(pkg.description || '');
    setIsActive(pkg.isActive);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      name,
      baseHallFee: Number(baseHallFee),
      pricePerPlate: Number(pricePerPlate),
      description,
      isActive,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#122B4C]">Event & Catering Packages</h1>
          <p className="text-sm text-slate-500">
            Configure per-plate catering rates and base hall fees for quick booking billing.
          </p>
        </div>
        {isOwner && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold transition"
          >
            <Plus className="w-4 h-4" />
            Add Package
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 bg-white rounded-xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : packages.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
          No event packages configured yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-lg bg-[#122B4C]/10 text-[#122B4C]">
                      <Utensils className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-[#122B4C]">{pkg.name}</h3>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold ${
                          pkg.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {pkg.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-slate-500">Base Hall Fee</p>
                    <p className="font-bold text-[#122B4C] text-sm">
                      ৳{Number(pkg.baseHallFee).toLocaleString()}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                    <p className="text-emerald-700">Price / Plate</p>
                    <p className="font-bold text-[#009D85] text-sm">
                      ৳{Number(pkg.pricePerPlate).toLocaleString()}
                    </p>
                  </div>
                </div>

                {pkg.description && (
                  <p className="text-xs text-slate-600 mt-3 line-clamp-2">{pkg.description}</p>
                )}
              </div>

              {isOwner && (
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => openEdit(pkg)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Delete ${pkg.name}?`)) {
                        deleteMutation.mutate(pkg.id);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#122B4C] text-white">
              <h2 className="text-lg font-bold">{editingPkg ? 'Edit Package' : 'New Event Package'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-1.5 text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Package Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Royal Wedding Kacchi Buffet"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Base Hall Fee (৳) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={baseHallFee}
                    onChange={(e) => setBaseHallFee(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Price Per Plate (৳) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pricePerPlate}
                    onChange={(e) => setPricePerPlate(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Package is active for new bookings
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold"
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save Package'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
