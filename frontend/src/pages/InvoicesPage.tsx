import { Plus, Search, X, FileText } from 'lucide-react';
import { useState } from 'react';
import { Card } from '@components/ui/Card';
import { Button } from '@components/ui/Button';
import { Input } from '@components/ui/Input';
import { Badge } from '@components/ui/Badge';
import { Select } from '@components/ui/Select';

export default function InvoicesPage() {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
          <p className="text-gray-600">Manage your invoices and payments</p>
        </div>
        <Button onClick={() => { /* setEditingInvoice(null); setShowForm(true); */ }}>
          <Plus className="w-4 h-4 mr-2" />
          Generate Invoice
        </Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              type="text"
              placeholder="Search invoices..."
              value={filters.search}
              onChange={e => setFilters({ ...filters, search: e.target.value })}
            />
          </div>
          <Select
            value={filters.status}
            onChange={e => setFilters({ ...filters, status: e.target.value })}
            options={[
              { value: '', label: 'All Status' },
              { value: 'DRAFT', label: 'Draft' },
              { value: 'SENT', label: 'Sent' },
              { value: 'PAID', label: 'Paid' },
              { value: 'OVERDUE', label: 'Overdue' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
            placeholder="All Status"
          />
          {(filters.search || filters.status) && (
            <Button variant="ghost" onClick={() => setFilters({ search: '', status: '' })}>
              <X className="w-4 h-4 mr-1" /> Clear
            </Button>
          )}
        </div>
      </Card>

      <Card>
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Invoices (Coming Soon)</h3>
        </div>
        <div className="p-8 text-center text-gray-500">
          <FileText className="w-12 h-12 mx-auto text-gray-300 mb-4" />
          <p>Invoice management features coming soon</p>
          <p className="text-sm mt-2">Invoice generation, PDF export, payment tracking, reminders</p>
        </div>
      </Card>
    </div>
  );
}