import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CalendarCheck,
  Wallet,
  ShieldCheck,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@services/api';
import { Organization, SubscriptionPlan } from '@types';

interface PlatformStats {
  totalOrganizations: number;
  activeOrganizations: number;
  expiredSubscriptions: number;
  trialOrganizations: number;
  totalUsers: number;
  totalHalls: number;
  totalBookings: number;
  platformRevenue: number;
  estimatedMonthlyPlanRevenue: number;
}

interface AdminOrg extends Organization {
  _count: {
    users: number;
    halls: number;
    bookings: number;
  };
}

export default function SuperAdminPage() {
  const queryClient = useQueryClient();

  const [planName, setPlanName] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState(3000);
  const [maxHalls, setMaxHalls] = useState(5);
  const [durationDays, setDurationDays] = useState(30);
  const [smsEnabled, setSmsEnabled] = useState(true);

  const { data: stats } = useQuery({
    queryKey: ['adminStats'],
    queryFn: () => api.get<PlatformStats>('/admin/stats'),
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['adminPlans'],
    queryFn: () => api.get<SubscriptionPlan[]>('/admin/plans'),
  });

  const { data: organizations = [], isLoading } = useQuery({
    queryKey: ['adminOrganizations'],
    queryFn: () => api.get<AdminOrg[]>('/admin/organizations'),
  });

  const createPlanMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<SubscriptionPlan>('/admin/plans', payload),
    onSuccess: () => {
      toast.success('Subscription plan created');
      setPlanName('');
      queryClient.invalidateQueries({ queryKey: ['adminPlans'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to create plan'),
  });

  const subMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      api.patch<AdminOrg>(`/admin/organizations/${id}/subscription`, payload),
    onSuccess: (updated) => {
      toast.success(`${updated.name} subscription updated`);
      queryClient.invalidateQueries({ queryKey: ['adminOrganizations'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
      queryClient.invalidateQueries({ queryKey: ['adminPlans'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to update subscription'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-[#122B4C] text-[#F3A712]">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#122B4C]">Platform Super Admin & Billing</h1>
          <p className="text-sm text-slate-500">
            Manage SaaS subscription plans, organization expiry dates, active status, and platform revenue.
          </p>
        </div>
      </div>

      {/* Platform Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Organizations</p>
            <p className="text-2xl font-bold text-[#122B4C] mt-1">{stats?.totalOrganizations ?? 0}</p>
            <p className="text-[11px] text-[#009D85] mt-0.5">
              {stats?.trialOrganizations ?? 0} on Trial
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#122B4C]/10 text-[#122B4C]">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Active vs Expired</p>
            <p className="text-2xl font-bold text-[#009D85] mt-1">
              {stats?.activeOrganizations ?? 0}{' '}
              <span className="text-base font-semibold text-red-600">
                / {stats?.expiredSubscriptions ?? 0} exp
              </span>
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 text-[#009D85]">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Monthly Plan Revenue (MRR)</p>
            <p className="text-2xl font-bold text-[#122B4C] mt-1">
              ৳{(stats?.estimatedMonthlyPlanRevenue ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F3A712]/15 text-[#d98a00]">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Platform Bookings Volume</p>
            <p className="text-2xl font-bold text-[#009D85] mt-1">
              ৳{(stats?.platformRevenue ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats?.totalBookings ?? 0} bookings</p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
            <CalendarCheck className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Subscription Plans Management */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPlanMutation.mutate({
              name: planName,
              monthlyPrice: Number(monthlyPrice),
              maxHalls: Number(maxHalls),
              durationDays: Number(durationDays),
              smsEnabled,
            });
          }}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
        >
          <h2 className="text-base font-bold text-[#122B4C] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#009D85]" />
            Create Subscription Plan
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Name *</label>
            <input
              type="text"
              required
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              placeholder="e.g., Enterprise Plan"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Price (৳)</label>
              <input
                type="number"
                min={0}
                required
                value={monthlyPrice}
                onChange={(e) => setMonthlyPrice(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Max Halls</label>
              <input
                type="number"
                min={1}
                required
                value={maxHalls}
                onChange={(e) => setMaxHalls(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Days</label>
              <input
                type="number"
                min={1}
                required
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={smsEnabled}
              onChange={(e) => setSmsEnabled(e.target.checked)}
            />
            Enable SMS notifications
          </label>
          <button
            type="submit"
            disabled={createPlanMutation.isPending}
            className="w-full py-2 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold transition"
          >
            {createPlanMutation.isPending ? 'Creating...' : 'Create Plan'}
          </button>
        </form>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-[#122B4C] mb-3">Available SaaS Plans</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-[#122B4C]">{plan.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Max {plan.maxHalls} halls • {plan.durationDays} days •{' '}
                      {plan.smsEnabled ? 'SMS Included' : 'No SMS'}
                    </p>
                  </div>
                  <span className="text-base font-extrabold text-[#009D85]">
                    ৳{Number(plan.monthlyPrice).toLocaleString()}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-3">
                  Active subscribers: <span className="font-bold">{plan._count?.organizations ?? 0}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Organizations Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-[#122B4C]">Organizations & Subscription Controls</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Status & Active</th>
                <th className="px-4 py-3">Expires At</th>
                <th className="px-4 py-3 text-right">Quick Renew / Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading organizations...
                  </td>
                </tr>
              ) : (
                organizations.map((org) => {
                  const isExpired =
                    org.subscriptionExpiresAt && new Date(org.subscriptionExpiresAt) < new Date();
                  return (
                    <tr key={org.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#122B4C]">{org.name}</p>
                        <p className="text-xs text-slate-500">
                          /venues/{org.slug} • {org._count.halls} halls • {org._count.bookings} bookings
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={org.planId || ''}
                          onChange={(e) =>
                            subMutation.mutate({
                              id: org.id,
                              payload: { planId: e.target.value || null },
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                        >
                          <option value="">No Plan</option>
                          {plans.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (৳{p.monthlyPrice})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <select
                            value={org.subscriptionStatus}
                            onChange={(e) =>
                              subMutation.mutate({
                                id: org.id,
                                payload: { subscriptionStatus: e.target.value },
                              })
                            }
                            className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                          >
                            <option value="ACTIVE">ACTIVE</option>
                            <option value="TRIAL">TRIAL</option>
                            <option value="PAST_DUE">PAST_DUE</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              subMutation.mutate({
                                id: org.id,
                                payload: { isActive: !org.isActive },
                              })
                            }
                            className={`px-2 py-1 rounded text-[11px] font-bold ${
                              org.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {org.isActive ? 'Active' : 'Suspended'}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {org.subscriptionExpiresAt ? (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              isExpired ? 'text-red-600' : 'text-slate-700'
                            }`}
                          >
                            {isExpired ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-[#009D85]" />
                            )}
                            {new Date(org.subscriptionExpiresAt).toLocaleDateString('en-GB')}
                          </span>
                        ) : (
                          <span className="text-slate-400">No expiry</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            subMutation.mutate({
                              id: org.id,
                              payload: {
                                extendDays: 30,
                                subscriptionStatus: 'ACTIVE',
                                isActive: true,
                              },
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-xs font-semibold"
                        >
                          +30 Days
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            subMutation.mutate({
                              id: org.id,
                              payload: {
                                extendDays: 365,
                                subscriptionStatus: 'ACTIVE',
                                isActive: true,
                              },
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#122B4C] hover:bg-[#0d2038] text-white text-xs font-semibold"
                        >
                          +1 Year
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
