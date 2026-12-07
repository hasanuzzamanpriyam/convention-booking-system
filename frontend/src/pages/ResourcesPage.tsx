import { Plus, Search, Package } from 'lucide-react';
import { useState } from 'react';
import { Card } from '@components/ui/Card';
import { Button } from '@components/ui/Button';
import { Input } from '@components/ui/Input';
import { Select } from '@components/ui/Select';

export default function ResourcesPage() {
  const [filters, setFilters] = useState({
    search: '',
    category: '',
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Resources</h1>
          <p className="text-gray-600">Manage your equipment and services</p>
        </div>
        <Button onClick={() => { /* setEditingResource(null); setShowForm(true); */ }}>
          <Plus className="w-4 h-4 mr-2" />
          Add Resource
        </Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              type="text"
              placeholder="Search resources..."
              value={filters.search}
              onChange={e => setFilters({ ...filters, search: e.target.value })}
            />
          </div>
          <Select
            value={filters.category}
            onChange={e => setFilters({ ...filters, category: e.target.value })}
            options={[
              { value: '', label: 'All Categories' },
              { value: 'AV', label: 'Audio/Visual' },
              { value: 'CATERING', label: 'Catering' },
              { value: 'FURNITURE', label: 'Furniture' },
              { value: 'DECOR', label: 'Decor' },
              { value: 'OTHER', label: 'Other' },
            ]}
            placeholder="All Categories"
          />
        </div>
      </Card>

      <Card>
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Resources (Coming Soon)</h3>
        </div>
        <div className="p-8 text-center text-gray-500">
          <Package className="w-12 h-12 mx-auto text-gray-300 mb-4" />
          <p>Resource management features coming soon</p>
          <p className="text-sm mt-2">Equipment tracking, inventory management, availability calendar</p>
        </div>
      </Card>
    </div>
  );
}