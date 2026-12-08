import { useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { api } from '@services/api';
import { AuditLog } from '@types';

export default function AuditLogsPage() {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['auditLogs'],
    queryFn: () => api.get<AuditLog[]>('/audit-logs'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-[#122B4C] text-[#F3A712]">
          <History className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#122B4C]">Immutable Audit Logs</h1>
          <p className="text-sm text-slate-500">
            Track every booking creation, status change, payment, reschedule, cancellation, and adjustment.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Before</th>
                <th className="px-4 py-3">After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No audit logs recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 align-top">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                      {new Date(log.createdAt).toLocaleString('en-GB')}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#122B4C]/10 text-[#122B4C]">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-slate-900">{log.entityType}</p>
                      <p className="font-mono text-[11px] text-slate-500">#{log.entityId.slice(-8)}</p>
                    </td>
                    <td className="px-4 py-3 text-[11px] font-mono text-slate-600 max-w-xs break-all">
                      {log.beforeJson ? JSON.stringify(log.beforeJson) : '—'}
                    </td>
                    <td className="px-4 py-3 text-[11px] font-mono text-emerald-800 max-w-xs break-all">
                      {log.afterJson ? JSON.stringify(log.afterJson) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
