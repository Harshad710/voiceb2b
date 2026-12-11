'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAdminRetailers } from '@/lib/api';
import { AdminRetailer } from '@/lib/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AlertCircle, RefreshCw, Search } from 'lucide-react';

function formatDate(isoString: string | null): string {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
}

export default function AdminRetailersPage() {
  const [retailers, setRetailers] = useState<AdminRetailer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadRetailers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminRetailers();
      setRetailers(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRetailers();
  }, [loadRetailers]);

  const filteredRetailers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return retailers;
    return retailers.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q)
    );
  }, [retailers, searchQuery]);

  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Retailers
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Registered retailer accounts and order activity
          </p>
        </div>
        {!loading && !error && (
          <button
            onClick={loadRetailers}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200 transition-colors px-3 py-2 min-h-[40px] rounded-lg hover:bg-slate-800"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        )}
      </div>

      <div className="mb-5 w-full sm:max-w-md relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name or phone..."
          className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-lg bg-[#111827] border border-slate-800/80 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {loading && (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg bg-slate-800/60" />
          ))}
        </div>
      )}

      {!loading && error && (
        <Alert className="border-red-500/30 bg-red-500/10 text-red-400">
          <AlertCircle className="h-4 w-4 text-red-400" />
          <AlertTitle className="text-red-300 font-semibold">
            Could not load retailers
          </AlertTitle>
          <AlertDescription className="text-red-400/80 mt-1">
            {error}
            <button
              onClick={loadRetailers}
              className="block mt-3 underline underline-offset-2 hover:text-red-300 transition-colors"
            >
              Retry
            </button>
          </AlertDescription>
        </Alert>
      )}

      {!loading && !error && filteredRetailers.length === 0 && (
        <div className="text-center py-16 text-slate-500 rounded-xl border border-slate-800/60 bg-[#111827]">
          <p className="text-lg font-medium">
            {retailers.length === 0 ? 'No retailers yet' : 'No matching retailers'}
          </p>
          <p className="text-sm mt-1">
            {retailers.length === 0
              ? 'Registered retailers will appear here.'
              : 'Try a different name or phone number.'}
          </p>
        </div>
      )}

      {!loading && !error && filteredRetailers.length > 0 && (
        <div className="rounded-xl border border-slate-800/60 bg-[#111827] overflow-hidden shadow-xl shadow-black/20">
          <div className="overflow-x-auto">
            <Table className="min-w-[700px]">
              <TableHeader>
                <TableRow className="border-slate-800/60 hover:bg-transparent">
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4 pl-6">
                    Name
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4">
                    Phone
                  </TableHead>
                  <TableHead className="hidden md:table-cell text-slate-400 font-semibold text-xs uppercase tracking-wider py-4">
                    Address
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4">
                    Joined
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4">
                    Orders
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4">
                    Total Spent
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4 pr-6">
                    Last Order
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRetailers.map((retailer, index) => (
                  <TableRow
                    key={retailer._id}
                    className={`border-slate-800/40 transition-colors hover:bg-slate-800/30 ${
                      index % 2 === 0 ? 'bg-transparent' : 'bg-slate-900/20'
                    }`}
                  >
                    <TableCell className="py-4 pl-6 font-semibold text-slate-100 text-sm">
                      {retailer.name}
                    </TableCell>
                    <TableCell className="py-4 text-sm text-slate-300 tabular-nums">
                      {retailer.phone}
                    </TableCell>
                    <TableCell
                      className="hidden md:table-cell py-4 text-sm text-slate-400 max-w-xs truncate"
                      title={retailer.address || undefined}
                    >
                      {retailer.address || '—'}
                    </TableCell>
                    <TableCell className="py-4 text-sm text-slate-400">
                      {formatDate(retailer.createdAt)}
                    </TableCell>
                    <TableCell className="py-4 text-sm text-slate-200 tabular-nums">
                      {retailer.orderCount.toLocaleString('en-IN')}
                    </TableCell>
                    <TableCell className="py-4 text-sm font-semibold text-slate-100 tabular-nums">
                      {formatCurrency(retailer.totalSpent)}
                    </TableCell>
                    <TableCell className="py-4 pr-6 text-sm text-slate-400">
                      {formatDate(retailer.lastOrderAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
