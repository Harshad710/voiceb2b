'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchAdminStats } from '@/lib/api';
import { AdminStats } from '@/lib/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertCircle,
  ClipboardList,
  Clock,
  IndianRupee,
  RefreshCw,
  Users,
} from 'lucide-react';

function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminStats();
      setStats(data);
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
    loadStats();
  }, [loadStats]);

  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 md:mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Overview of orders, revenue, retailers, and catalog
          </p>
        </div>
        {!loading && !error && (
          <button
            onClick={loadStats}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200 transition-colors px-3 py-2 min-h-[40px] rounded-lg hover:bg-slate-800"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        )}
      </div>

      {loading && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl bg-slate-800/60" />
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl bg-slate-800/60" />
            ))}
          </div>
        </div>
      )}

      {!loading && error && (
        <Alert className="border-red-500/30 bg-red-500/10 text-red-400">
          <AlertCircle className="h-4 w-4 text-red-400" />
          <AlertTitle className="text-red-300 font-semibold">
            Could not load dashboard stats
          </AlertTitle>
          <AlertDescription className="text-red-400/80 mt-1">
            {error}
            <button
              onClick={loadStats}
              className="block mt-3 underline underline-offset-2 hover:text-red-300 transition-colors"
            >
              Retry
            </button>
          </AlertDescription>
        </Alert>
      )}

      {!loading && !error && stats && (
        <div className="space-y-6">
          {/* Four large cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-800/60 bg-[#111827] p-5 min-w-0">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <span>Total orders</span>
                <ClipboardList className="w-4 h-4 text-indigo-400 flex-shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-white mt-3 tabular-nums break-words">
                {stats.totalOrders.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800/60 bg-[#111827] p-5 min-w-0">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <span>Pending orders</span>
                <Clock className="w-4 h-4 text-amber-400 flex-shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-white mt-3 tabular-nums break-words">
                {stats.pendingOrders.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800/60 bg-[#111827] p-5 min-w-0">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <span>Total revenue</span>
                <IndianRupee className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-white mt-3 tabular-nums break-words">
                {formatCurrency(stats.totalRevenue)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800/60 bg-[#111827] p-5 min-w-0">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <span>Retailers</span>
                <Users className="w-4 h-4 text-sky-400 flex-shrink-0" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-white mt-3 tabular-nums break-words">
                {stats.retailerCount.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Smaller row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-800/60 bg-[#0d1426] p-4 flex items-center justify-between">
              <span className="text-sm text-slate-400">Processing</span>
              <span className="text-lg font-semibold text-amber-300 tabular-nums">
                {stats.processingOrders.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="rounded-xl border border-slate-800/60 bg-[#0d1426] p-4 flex items-center justify-between">
              <span className="text-sm text-slate-400">Delivered</span>
              <span className="text-lg font-semibold text-emerald-300 tabular-nums">
                {stats.deliveredOrders.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="rounded-xl border border-slate-800/60 bg-[#0d1426] p-4 flex items-center justify-between">
              <span className="text-sm text-slate-400">Active products</span>
              <span className="text-lg font-semibold text-indigo-300 tabular-nums">
                {stats.activeProductCount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
