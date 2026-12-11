'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Pencil, X } from 'lucide-react';
import {
  getRetailerData,
  logoutRetailer,
  ProfileError,
  retailerAuthHeaders,
  RetailerData,
  updateRetailerProfile,
} from '@/lib/shopApi';
import { countAddressWords, validateAddress, validateName } from '@/lib/validators';
import { Order } from '@/lib/types';

export default function ProfilePage() {
  const router = useRouter();
  const [retailer, setRetailer] = useState<RetailerData | null>(null);

  const [editingField, setEditingField] = useState<'name' | 'address' | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [savingField, setSavingField] = useState(false);
  const [fieldError, setFieldError] = useState('');

  const [stats, setStats] = useState({
    totalOrders: 0,
    totalSpent: 0,
    lastOrderDate: null as string | null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const data = getRetailerData();
    if (!data) {
      router.push('/shop/login');
      return;
    }
    setRetailer(data);

    const fetchStats = async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/orders/retailer/${data._id}`,
          {
            headers: retailerAuthHeaders(),
          }
        );

        if (!res.ok) {
          if (res.status === 401) {
            router.push('/shop/login');
            return;
          }
          throw new Error('Failed to fetch order history for stats');
        }

        const json = await res.json();
        const orders: Order[] = json.data || [];

        let totalSpent = 0;
        let lastOrderDate = null;

        if (orders.length > 0) {
          totalSpent = orders.reduce((sum, order) => sum + order.totalAmount, 0);

          const sortedOrders = [...orders].sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          lastOrderDate = sortedOrders[0].createdAt;
        }

        setStats({
          totalOrders: orders.length,
          totalSpent,
          lastOrderDate,
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load stats');
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [router]);

  const startEdit = (field: 'name' | 'address') => {
    if (!retailer || savingField) return;
    setFieldError('');
    setEditingField(field);
    setDraftValue(field === 'name' ? retailer.name : retailer.address || '');
  };

  const cancelEdit = () => {
    if (savingField) return;
    setEditingField(null);
    setDraftValue('');
    setFieldError('');
  };

  const saveEdit = async () => {
    if (!retailer || !editingField || savingField) return;
    setFieldError('');

    const check =
      editingField === 'name'
        ? validateName(draftValue)
        : validateAddress(draftValue);

    if (!check.valid) {
      setFieldError(check.error || 'Invalid value.');
      return;
    }

    setSavingField(true);
    try {
      const payload =
        editingField === 'name'
          ? { name: check.value }
          : { address: check.value };

      const updated = await updateRetailerProfile(payload);
      const nextRetailer: RetailerData = {
        ...retailer,
        name: updated.name,
        address: updated.address,
      };
      setRetailer(nextRetailer);
      localStorage.setItem('retailer_data', JSON.stringify(nextRetailer));
      setEditingField(null);
      setDraftValue('');
    } catch (err: unknown) {
      if (err instanceof ProfileError && err.code === 'AUTH') {
        router.push('/shop/login');
        return;
      }
      setFieldError(
        err instanceof Error ? err.message : 'Could not update profile.'
      );
    } finally {
      setSavingField(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void saveEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  };

  const handleLogout = () => {
    logoutRetailer(() => {
      router.push('/shop/login');
    });
  };

  if (!retailer) {
    return null;
  }

  const addressWordCount = countAddressWords(draftValue);

  return (
    <div className="pb-24 bg-slate-50 min-h-screen">
      <div className="bg-[#185FA5] px-4 pt-10 pb-16 text-white text-center">
        <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-white/30">
          <span className="text-3xl font-bold">
            {retailer.name.charAt(0).toUpperCase()}
          </span>
        </div>
        <h1 className="text-2xl font-bold">{retailer.name}</h1>
        <p className="text-[#E6F1FB] opacity-90 mt-1">{retailer.phone}</p>
      </div>

      <div className="p-4 -mt-10 space-y-4 max-w-2xl mx-auto">
        {/* Profile Details Card */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Account Details</h2>

          {/* Name */}
          <div className="py-2 border-b border-slate-50">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">
              Name
            </p>
            {editingField === 'name' ? (
              <div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={savingField}
                    autoFocus
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#185FA5]"
                  />
                  <button
                    type="button"
                    onClick={saveEdit}
                    disabled={savingField}
                    aria-label="Save name"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[#185FA5] text-white hover:bg-[#134B82] disabled:opacity-60"
                  >
                    {savingField ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    disabled={savingField}
                    aria-label="Cancel edit name"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 disabled:opacity-60"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {fieldError && (
                  <p className="text-xs text-red-600 mt-1.5">{fieldError}</p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-900 break-words min-w-0">
                  {retailer.name}
                </span>
                <button
                  type="button"
                  onClick={() => startEdit('name')}
                  aria-label="Edit name"
                  className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-[#185FA5] hover:bg-slate-100 transition-colors flex-shrink-0"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Phone (non-editable) */}
          <div className="py-2 border-b border-slate-50">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">
              Phone Number
            </p>
            <p className="text-sm font-medium text-slate-900">{retailer.phone}</p>
          </div>

          {/* Address */}
          <div className="py-2">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                Address
              </p>
              {editingField === 'address' && (
                <span className="text-xs text-slate-400 tabular-nums">
                  {addressWordCount} / 15 words
                </span>
              )}
            </div>
            {editingField === 'address' ? (
              <div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={savingField}
                    placeholder="3 to 15 words, one line"
                    autoFocus
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#185FA5]"
                  />
                  <button
                    type="button"
                    onClick={saveEdit}
                    disabled={savingField}
                    aria-label="Save address"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[#185FA5] text-white hover:bg-[#134B82] disabled:opacity-60"
                  >
                    {savingField ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    disabled={savingField}
                    aria-label="Cancel edit address"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 disabled:opacity-60"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {fieldError && (
                  <p className="text-xs text-red-600 mt-1.5">{fieldError}</p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {retailer.address ? (
                  <span className="text-sm font-medium text-slate-900 break-words min-w-0">
                    {retailer.address}
                  </span>
                ) : (
                  <span className="text-sm text-slate-400 italic">
                    Address not added
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => startEdit('address')}
                  aria-label="Edit address"
                  className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-[#185FA5] hover:bg-slate-100 transition-colors flex-shrink-0"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Account Statistics Card */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 relative">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Account Statistics</h2>

          {loading ? (
            <div className="flex justify-center items-center py-6">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#185FA5]"></div>
            </div>
          ) : error ? (
            <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg text-center">
              {error}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-between items-center py-3 border-b border-slate-50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[#E6F1FB] text-[#185FA5] rounded-lg">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" />
                    </svg>
                  </div>
                  <span className="text-slate-600 font-medium">Total Orders Placed</span>
                </div>
                <span className="font-bold text-slate-900">{stats.totalOrders}</span>
              </div>

              <div className="flex justify-between items-center py-3 border-b border-slate-50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <span className="text-slate-600 font-medium">Lifetime Spent</span>
                </div>
                <span className="font-bold text-[#185FA5]">₹{stats.totalSpent.toFixed(2)}</span>
              </div>

              <div className="flex justify-between items-center py-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                    </svg>
                  </div>
                  <span className="text-slate-600 font-medium">Most Recent Order</span>
                </div>
                <span className="font-medium text-slate-900">
                  {stats.lastOrderDate
                    ? new Date(stats.lastOrderDate).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : 'N/A'}
                </span>
              </div>
            </div>
          )}
        </div>

        <button
          onClick={handleLogout}
          className="w-full mt-6 flex items-center justify-center gap-2 py-3.5 px-4 bg-white text-red-600 rounded-xl font-medium shadow-sm border border-red-100 hover:bg-red-50 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
          </svg>
          Log Out
        </button>
      </div>
    </div>
  );
}
