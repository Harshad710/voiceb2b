'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  archiveAdminProduct,
  createAdminProduct,
  fetchAdminProducts,
  restoreAdminProduct,
  updateAdminProduct,
} from '@/lib/api';
import { Product } from '@/lib/types';
import ProductImage from '@/components/ProductImage';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AlertCircle, Plus, RefreshCw, Search, X } from 'lucide-react';

interface ProductFormState {
  name: string;
  brand: string;
  category: string;
  weight: string;
  price: string;
  aliases: string;
  imageUrl: string;
  inStock: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  brand: '',
  category: '',
  weight: '',
  price: '',
  aliases: '',
  imageUrl: '',
  inStock: true,
};

function formatPrice(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [panelOpen, setPanelOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminProducts();
      setProducts(data);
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
    loadProducts();
  }, [loadProducts]);

  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!showArchived && p.isActive === false) return false;
      if (!q) return true;
      const inName = p.name.toLowerCase().includes(q);
      const inBrand = (p.brand || '').toLowerCase().includes(q);
      const inAliases = (p.aliases || []).some((a) => a.toLowerCase().includes(q));
      return inName || inBrand || inAliases;
    });
  }, [products, searchQuery, showArchived]);

  const openAddPanel = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setPanelOpen(true);
  };

  const openEditPanel = (product: Product) => {
    setEditingId(product._id);
    setForm({
      name: product.name,
      brand: product.brand || '',
      category: product.category || '',
      weight: product.weight || '',
      price: String(product.price),
      aliases: (product.aliases || []).join(', '),
      imageUrl: product.imageUrl || '',
      inStock: product.inStock,
    });
    setFormError(null);
    setPanelOpen(true);
  };

  const closePanel = () => {
    if (saving) return;
    setPanelOpen(false);
    setEditingId(null);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormError('Product name is required.');
      return;
    }
    const parsedPrice = Number(form.price);
    if (form.price.trim() === '' || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError('Price must be a number >= 0.');
      return;
    }

    const aliases = form.aliases
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const payload = {
      name: trimmedName,
      brand: form.brand.trim(),
      category: form.category.trim(),
      weight: form.weight.trim(),
      price: parsedPrice,
      inStock: form.inStock,
      imageUrl: form.imageUrl.trim(),
      aliases,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateAdminProduct(editingId, payload);
      } else {
        await createAdminProduct(payload);
      }
      setPanelOpen(false);
      setEditingId(null);
      await loadProducts();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save product.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (product: Product) => {
    setActionError(null);
    const nextInStock = !product.inStock;
    setProducts((prev) =>
      prev.map((p) => (p._id === product._id ? { ...p, inStock: nextInStock } : p))
    );

    try {
      const updated = await updateAdminProduct(product._id, {
        name: product.name,
        brand: product.brand,
        category: product.category,
        weight: product.weight || '',
        price: product.price,
        inStock: nextInStock,
        imageUrl: product.imageUrl || '',
        aliases: product.aliases || [],
      });
      setProducts((prev) =>
        prev.map((p) => (p._id === product._id ? updated : p))
      );
    } catch (err) {
      setProducts((prev) =>
        prev.map((p) => (p._id === product._id ? { ...p, inStock: product.inStock } : p))
      );
      setActionError(
        err instanceof Error ? err.message : 'Failed to update stock status.'
      );
    }
  };

  const handleArchive = async (id: string) => {
    setActionError(null);
    setBusyRowId(id);
    try {
      const updated = await archiveAdminProduct(id);
      setProducts((prev) => prev.map((p) => (p._id === id ? updated : p)));
      setConfirmArchiveId(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to archive product.'
      );
    } finally {
      setBusyRowId(null);
    }
  };

  const handleRestore = async (id: string) => {
    setActionError(null);
    setBusyRowId(id);
    try {
      const updated = await restoreAdminProduct(id);
      setProducts((prev) => prev.map((p) => (p._id === id ? updated : p)));
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to restore product.'
      );
    } finally {
      setBusyRowId(null);
    }
  };

  return (
    <div className="p-4 md:p-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Products
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage catalog items, stock availability, and voice aliases
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!loading && !error && (
            <button
              onClick={loadProducts}
              className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200 transition-colors px-3 py-2 min-h-[40px] rounded-lg hover:bg-slate-800"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
          )}
          <button
            onClick={openAddPanel}
            className="flex items-center gap-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 min-h-[40px] rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add product
          </button>
        </div>
      </div>

      {/* Inline Add / Edit Panel */}
      {panelOpen && (
        <div className="mb-6 rounded-xl border border-slate-800/80 bg-[#111827] p-4 sm:p-6 shadow-xl shadow-black/20">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">
              {editingId ? 'Edit product' : 'Add product'}
            </h2>
            <button
              type="button"
              onClick={closePanel}
              disabled={saving}
              className="text-slate-400 hover:text-slate-200 p-1 rounded-lg hover:bg-slate-800"
              aria-label="Close form"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {formError && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Name *
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  disabled={saving}
                  placeholder="e.g. Tata Salt"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/70 border border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Brand
                </label>
                <input
                  type="text"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  disabled={saving}
                  placeholder="e.g. Tata"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/70 border border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Category
                </label>
                <input
                  type="text"
                  list="admin-product-categories"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  disabled={saving}
                  placeholder="e.g. Staples"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/70 border border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <datalist id="admin-product-categories">
                  {existingCategories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Weight
                  </label>
                  <input
                    type="text"
                    value={form.weight}
                    onChange={(e) => setForm({ ...form, weight: e.target.value })}
                    disabled={saving}
                    placeholder="e.g. 1kg"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900/70 border border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Price (₹) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    disabled={saving}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900/70 border border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Aliases
              </label>
              <textarea
                rows={2}
                value={form.aliases}
                onChange={(e) => setForm({ ...form, aliases: e.target.value })}
                disabled={saving}
                placeholder="sabun, soap, heil"
                className="w-full px-3 py-2 rounded-lg bg-slate-900/70 border border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-xs text-slate-500 mt-1">
                Words retailers may say or voice may hear, e.g. sabun, soap, heil
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Image URL
                </label>
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  disabled={saving}
                  placeholder="/products/tata-salt.webp"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900/70 border border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-xs text-slate-500 mt-1">
                  /products/file.webp or an https link; leave empty for a placeholder
                </p>
              </div>
              <div className="w-16 h-16 rounded-lg bg-slate-800/80 border border-slate-700 flex items-center justify-center p-1 flex-shrink-0">
                <ProductImage
                  src={form.imageUrl.trim()}
                  category={form.category.trim()}
                  alt={form.name.trim() || 'Preview'}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.inStock}
                  onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
                  disabled={saving}
                  className="rounded border-slate-600 bg-slate-900 text-indigo-500 focus:ring-indigo-500"
                />
                In stock
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={closePanel}
                  disabled={saving}
                  className="px-4 py-2 text-sm text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                >
                  {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create product'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="relative w-full sm:flex-1 sm:min-w-[240px] sm:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, brand, or alias..."
            className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-lg bg-[#111827] border border-slate-800/80 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <label className="inline-flex items-center gap-2 min-h-[40px] text-sm text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="rounded border-slate-600 bg-slate-900 text-indigo-500 focus:ring-indigo-500"
          />
          Show archived
        </label>
      </div>

      {actionError && (
        <Alert className="mb-4 border-red-500/30 bg-red-500/10 text-red-400">
          <AlertCircle className="h-4 w-4 text-red-400" />
          <AlertTitle className="text-red-300 font-semibold">Action failed</AlertTitle>
          <AlertDescription className="text-red-400/80">{actionError}</AlertDescription>
        </Alert>
      )}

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
            Could not load products
          </AlertTitle>
          <AlertDescription className="text-red-400/80 mt-1">
            {error}
            <button
              onClick={loadProducts}
              className="block mt-3 underline underline-offset-2 hover:text-red-300 transition-colors"
            >
              Retry
            </button>
          </AlertDescription>
        </Alert>
      )}

      {!loading && !error && filteredProducts.length === 0 && (
        <div className="text-center py-16 text-slate-500 rounded-xl border border-slate-800/60 bg-[#111827]">
          <p className="text-lg font-medium">No matching products</p>
          <p className="text-sm mt-1">
            Try clearing your search or toggling &ldquo;Show archived&rdquo;.
          </p>
        </div>
      )}

      {!loading && !error && filteredProducts.length > 0 && (
        <div className="rounded-xl border border-slate-800/60 bg-[#111827] overflow-hidden shadow-xl shadow-black/20">
          <div className="overflow-x-auto">
            <Table className="min-w-[680px]">
              <TableHeader>
                <TableRow className="border-slate-800/60 hover:bg-transparent">
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4 pl-6">
                    Product
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4">
                    Category
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4">
                    Price
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4">
                    Stock
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4">
                    Status
                  </TableHead>
                  <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider py-4 pr-6 text-right">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product, index) => {
                  const isArchived = product.isActive === false;
                  const isConfirming = confirmArchiveId === product._id;
                  const isBusy = busyRowId === product._id;

                  return (
                    <TableRow
                      key={product._id}
                      className={`border-slate-800/40 transition-colors hover:bg-slate-800/30 ${
                        index % 2 === 0 ? 'bg-transparent' : 'bg-slate-900/20'
                      }`}
                    >
                      <TableCell className="py-3.5 pl-6">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-slate-800/70 border border-slate-700/60 flex items-center justify-center p-1 flex-shrink-0">
                            <ProductImage
                              src={product.imageUrl}
                              category={product.category}
                              alt={product.name}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-100 text-sm">
                              {product.name}
                            </p>
                            <p className="text-xs text-slate-400">
                              {product.brand}
                              {product.weight ? ` · ${product.weight}` : ''}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="py-3.5 text-sm text-slate-300">
                        {product.category || '—'}
                      </TableCell>

                      <TableCell className="py-3.5 text-sm font-semibold text-slate-100 tabular-nums">
                        {formatPrice(product.price)}
                      </TableCell>

                      <TableCell className="py-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleStock(product)}
                          disabled={isBusy}
                          title="Click to toggle stock"
                          className="cursor-pointer"
                        >
                          {product.inStock ? (
                            <Badge className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25">
                              In stock
                            </Badge>
                          ) : (
                            <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25">
                              Out of stock
                            </Badge>
                          )}
                        </button>
                      </TableCell>

                      <TableCell className="py-3.5">
                        {isArchived ? (
                          <Badge className="bg-slate-700/50 text-slate-300 border border-slate-600/50">
                            Archived
                          </Badge>
                        ) : (
                          <Badge className="bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                            Active
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="py-3.5 pr-6 text-right">
                        <div className="inline-flex flex-wrap justify-end items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditPanel(product)}
                            disabled={isBusy}
                            className="text-xs font-medium text-slate-300 hover:text-white px-2.5 py-1.5 min-h-[40px] md:min-h-0 rounded-md bg-slate-800/70 hover:bg-slate-700 transition-colors"
                          >
                            Edit
                          </button>

                          {isArchived ? (
                            <button
                              type="button"
                              onClick={() => handleRestore(product._id)}
                              disabled={isBusy}
                              className="text-xs font-medium text-emerald-300 hover:text-emerald-200 px-2.5 py-1.5 min-h-[40px] md:min-h-0 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 transition-colors"
                            >
                              Restore
                            </button>
                          ) : isConfirming ? (
                            <span className="inline-flex items-center gap-1.5 text-xs">
                              <span className="text-slate-400">Archive?</span>
                              <button
                                type="button"
                                onClick={() => handleArchive(product._id)}
                                disabled={isBusy}
                                className="font-medium text-red-300 hover:text-red-200 px-2.5 py-1.5 min-h-[40px] md:min-h-0 rounded bg-red-500/20 hover:bg-red-500/30"
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmArchiveId(null)}
                                disabled={isBusy}
                                className="font-medium text-slate-300 hover:text-white px-2.5 py-1.5 min-h-[40px] md:min-h-0 rounded bg-slate-800 hover:bg-slate-700"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmArchiveId(product._id)}
                              disabled={isBusy}
                              className="text-xs font-medium text-red-300 hover:text-red-200 px-2.5 py-1.5 min-h-[40px] md:min-h-0 rounded-md bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition-colors"
                            >
                              Archive
                            </button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
