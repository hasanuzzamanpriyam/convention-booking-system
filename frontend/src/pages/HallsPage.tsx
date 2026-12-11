import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, Users, Trash2, Edit2, X, Upload, Image } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@services/api';
import { Hall } from '@types';
import { useLanguage } from '@contexts/LanguageContext';
import { useAuth } from '@hooks/useAuth';

export default function HallsPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';
  const queryClient = useQueryClient();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHall, setEditingHall] = useState<Hall | null>(null);
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState(500);
  const [basePrice, setBasePrice] = useState(80000);
  const [description, setDescription] = useState('');
  const [parentHallId, setParentHallId] = useState('');

  // Photo upload state per hall
  const [hallPhotos, setHallPhotos] = useState<Record<string, { uploading: boolean; previews: string[] }>>({});
  const hallPhotosInitialized = useRef(false);

  const { data: halls = [], isLoading } = useQuery({
    queryKey: ['halls'],
    queryFn: () => api.get<Hall[]>('/halls'),
  });

  // Initialize photo previews from halls data - only once on mount
  useEffect(() => {
    if (hallPhotosInitialized.current) return;
    const initial: Record<string, { uploading: boolean; previews: string[] }> = {};
    halls.forEach((h) => {
      initial[h.id] = { uploading: false, previews: h.photos || [] };
    });
    setHallPhotos(initial);
    hallPhotosInitialized.current = true;
  }, []);

  // Sync hallPhotos when hall list actually changes (add/remove halls)
  const prevHallIdsRef = useRef<string[]>([]);
  useEffect(() => {
    if (!hallPhotosInitialized.current) return;
    const currentIds = halls.map((h) => h.id).sort();
    const prevIds = prevHallIdsRef.current;
    if (currentIds.length !== prevIds.length || currentIds.some((id, i) => id !== prevIds[i])) {
      // Hall list changed - add new halls, remove deleted ones
      setHallPhotos((prev) => {
        const next = { ...prev };
        currentIds.forEach((id) => {
          const hall = halls.find((h) => h.id === id);
          if (!next[id] && hall) {
            next[id] = { uploading: false, previews: hall.photos || [] };
          }
        });
        prevIds.forEach((id) => {
          if (!currentIds.includes(id)) {
            delete next[id];
          }
        });
        return next;
      });
      prevHallIdsRef.current = currentIds;
    }
  }, [halls]);

  const saveMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      capacity: number;
      basePrice: number;
      description?: string;
      parentHallId?: string | null;
    }) =>
      editingHall ? api.put<Hall>(`/halls/${editingHall.id}`, payload) : api.post<Hall>('/halls', payload),
    onSuccess: () => {
      toast.success(editingHall ? 'Hall updated' : 'Hall created');
      queryClient.invalidateQueries({ queryKey: ['halls'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      // Invalidate public venues cache so new/updated halls appear on /venues immediately
      queryClient.invalidateQueries({ queryKey: ['publicVenuesSearch'] });
      queryClient.invalidateQueries({ queryKey: ['publicVenueAvailability'] });
      closeModal();
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to save hall'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/halls/${id}`),
    onSuccess: () => {
      toast.success('Hall deleted');
      queryClient.invalidateQueries({ queryKey: ['halls'] });
      // Invalidate public venues cache so deleted halls disappear from /venues immediately
      queryClient.invalidateQueries({ queryKey: ['publicVenuesSearch'] });
      queryClient.invalidateQueries({ queryKey: ['publicVenueAvailability'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Cannot delete hall with existing bookings'),
  });

  // Photo upload handler for a specific hall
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
      // Invalidate public venues cache so photo changes appear on /venues immediately
      queryClient.invalidateQueries({ queryKey: ['publicVenuesSearch'] });
      queryClient.invalidateQueries({ queryKey: ['publicVenueAvailability'] });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload photos');
      setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], uploading: false } }));
    } finally {
      e.target.value = '';
    }
  };

  // Delete photo handler
  const handleDeletePhoto = async (hallId: string, photoIndex: number) => {
    if (!confirm('Delete this photo?')) return;
    try {
      const { photos } = await api.deleteHallPhoto(hallId, photoIndex);
      setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], previews: photos } }));
      toast.success('Photo deleted');
      queryClient.invalidateQueries({ queryKey: ['halls'] });
      // Invalidate public venues cache so photo changes appear on /venues immediately
      queryClient.invalidateQueries({ queryKey: ['publicVenuesSearch'] });
      queryClient.invalidateQueries({ queryKey: ['publicVenueAvailability'] });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete photo');
    }
  };

  const openCreate = () => {
    setEditingHall(null);
    setName('');
    setCapacity(500);
    setBasePrice(80000);
    setDescription('');
    setParentHallId('');
    setIsModalOpen(true);
  };

  const openEdit = (hall: Hall) => {
    setEditingHall(hall);
    setName(hall.name);
    setCapacity(hall.capacity);
    setBasePrice(Number(hall.basePrice));
    setDescription(hall.description || '');
    setParentHallId(hall.parentHallId || '');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingHall(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      name,
      capacity: Number(capacity),
      basePrice: Number(basePrice),
      description,
      parentHallId: parentHallId || null,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#122B4C]">{t('manageHalls')}</h1>
          <p className="text-sm text-slate-500">Configure convention halls, capacities, and base pricing.</p>
        </div>
        {isOwner && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold transition"
          >
            <Plus className="w-4 h-4" />
            {t('addHall')}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 bg-white rounded-xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {halls.map((hall) => (
            <div
              key={hall.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-lg bg-[#122B4C]/10 text-[#122B4C]">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{hall.name}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Users className="w-3.5 h-3.5" />
                        {hall.capacity} {t('guests')}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                    ৳{Number(hall.basePrice).toLocaleString()}
                  </span>
                </div>
                {hall.parentHall && (
                  <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded mt-2 inline-block">
                    Partition of: {hall.parentHall.name}
                  </p>
                )}
                {hall.childHalls && hall.childHalls.length > 0 && (
                  <p className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-1 rounded mt-2 inline-block">
                    Combined Floor ({hall.childHalls.length} partitions)
                  </p>
                )}
                {hall.description && (
                  <p className="text-xs text-slate-600 mt-3 line-clamp-2">{hall.description}</p>
                )}

                {/* Hall Photos Gallery */}
                {isOwner && (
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
                )}

              </div>

              {isOwner && (
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => openEdit(hall)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Delete ${hall.name}?`)) {
                        deleteMutation.mutate(hall.id);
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
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                {editingHall ? 'Edit Hall' : t('addHall')}
              </h2>
              <button onClick={closeModal} className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('hallName')} *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="e.g., Grand Ballroom"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('capacity')} *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('basePrice')} *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={basePrice}
                    onChange={(e) => setBasePrice(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Parent / Combined Hall (Optional)
                </label>
                <select
                  value={parentHallId}
                  onChange={(e) => setParentHallId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="">None (Standalone or Combined Floor)</option>
                  {halls
                    .filter((h) => h.id !== editingHall?.id && !h.parentHallId)
                    .map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('description')}</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold"
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
