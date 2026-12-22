import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  LogIn,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MENU_CATEGORY_LIST } from '../data/bakeryData';
import {
  formatRelativeTime,
  getDefaultParStock,
  getStockStatus,
} from '../lib/inventoryUtils';
import {
  BakeryItem,
  InventoryRecord,
  MenuCategory,
  ProductVariant,
  StockStatus,
} from '../types/bakery';
import { formatINR } from '../utils/currency';

type InventoryFilter = 'all' | StockStatus;

interface InventoryEntry {
  item: BakeryItem;
  record: InventoryRecord;
  status: StockStatus;
  soldCount: number;
}

interface InventoryTabProps {
  items: BakeryItem[];
  inventoryById: Record<string, InventoryRecord>;
  syncedCount: number;
  isSyncing: boolean;
  onBackToStorefront: () => void;
  onUpdateStock: (
    itemId: string,
    stock: number,
    initialStock: number,
    lowStockThreshold: number
  ) => Promise<void>;
  onInitializeAll: () => Promise<void>;
  onApplyHigherDefaults: () => Promise<void>;
  onRestockLowAndOut: () => Promise<void>;
  onOpenStaffAccess: () => void;
  onAddToCart: (item: BakeryItem, variant: ProductVariant, qty: number) => void;
}

const STATUS_LABEL: Record<StockStatus, string> = {
  available: 'Available',
  low: 'Low / Decreasing',
  out: 'Out of Stock',
};

export function InventoryTab({
  items,
  inventoryById,
  syncedCount,
  isSyncing,
  onBackToStorefront,
  onUpdateStock,
  onInitializeAll,
  onApplyHigherDefaults,
  onRestockLowAndOut,
  onOpenStaffAccess,
  onAddToCart,
}: InventoryTabProps) {
  const { user, isAdmin, isOwner, signInWithGoogle } = useAuth();
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | MenuCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [editingDraft, setEditingDraft] = useState<{
    itemId: string;
    stock: string;
    initialStock: string;
    lowStockThreshold: string;
  } | null>(null);

  const entries = useMemo<InventoryEntry[]>(() => {
    return items.map((item) => {
      const record = inventoryById[item.id];
      const status = getStockStatus(record.stock, record.lowStockThreshold);
      const soldCount = Math.max(0, record.initialStock - record.stock);
      return { item, record, status, soldCount };
    });
  }, [items, inventoryById]);

  const counts = useMemo(() => {
    let available = 0;
    let low = 0;
    let out = 0;
    for (const entry of entries) {
      if (entry.status === 'available') available += 1;
      else if (entry.status === 'low') low += 1;
      else out += 1;
    }
    return { total: entries.length, available, low, out };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = entries.filter((entry) => {
      const matchesStatus = filter === 'all' || entry.status === filter;
      const matchesCategory =
        categoryFilter === 'All' || entry.item.category === categoryFilter;
      const matchesSearch =
        !q ||
        entry.item.name.toLowerCase().includes(q) ||
        entry.item.category.toLowerCase().includes(q);
      return matchesStatus && matchesCategory && matchesSearch;
    });

    // Surface out-of-stock first, then low/decreasing, then available (sorted by lowest %)
    const rank: Record<StockStatus, number> = { out: 0, low: 1, available: 2 };
    return [...list].sort((a, b) => {
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      const ratioA = a.record.stock / Math.max(1, a.record.initialStock);
      const ratioB = b.record.stock / Math.max(1, b.record.initialStock);
      if (ratioA !== ratioB) return ratioA - ratioB;
      return a.item.name.localeCompare(b.item.name);
    });
  }, [entries, filter, categoryFilter, searchQuery]);

  const unsyncedCount = Math.max(0, items.length - syncedCount);
  const lowAndOutCount = counts.low + counts.out;
  const belowNewDefaultCount = useMemo(
    () =>
      items.filter((item) => {
        const rec = inventoryById[item.id];
        return rec && rec.initialStock < getDefaultParStock(item);
      }).length,
    [items, inventoryById]
  );

  async function handleStepStock(entry: InventoryEntry, delta: number) {
    setBusyId(entry.item.id);
    try {
      const nextStock = Math.max(0, Math.min(10000, entry.record.stock + delta));
      const nextInitial = Math.max(entry.record.initialStock, nextStock);
      await onUpdateStock(
        entry.item.id,
        nextStock,
        nextInitial,
        entry.record.lowStockThreshold
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickSet(entry: InventoryEntry, nextStock: number) {
    setBusyId(entry.item.id);
    try {
      const clamped = Math.max(0, Math.min(10000, nextStock));
      const nextInitial = Math.max(entry.record.initialStock, clamped);
      await onUpdateStock(
        entry.item.id,
        clamped,
        nextInitial,
        entry.record.lowStockThreshold
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveDraft() {
    if (!editingDraft) return;
    const stockVal = Math.max(0, parseInt(editingDraft.stock, 10) || 0);
    const parVal = Math.max(1, stockVal, parseInt(editingDraft.initialStock, 10) || 1);
    const threshVal = Math.max(
      0,
      Math.min(500, parseInt(editingDraft.lowStockThreshold, 10) || 0)
    );
    setBusyId(editingDraft.itemId);
    try {
      await onUpdateStock(editingDraft.itemId, stockVal, parVal, threshVal);
      setEditingDraft(null);
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulkInit() {
    setBulkBusy(true);
    try {
      await onInitializeAll();
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkRestock() {
    setBulkBusy(true);
    try {
      await onRestockLowAndOut();
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkRaiseDefaults() {
    setBulkBusy(true);
    try {
      await onApplyHigherDefaults();
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="flex-1 bg-[var(--color-canvas)]">
      {/* Editorial Forest-Pine Inventory Header */}
      <section className="bg-[#18271f] text-[#f8f7f3] border-b border-[#d6c096]/20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-10 py-14 sm:py-16 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div>
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-2 text-xs tracking-[0.03em] text-[#d6c096] hover:text-[#f8f7f3] transition-colors mb-5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Back to Storefront</span>
            </button>

            <h1 className="font-display text-[clamp(2.2rem,4vw,3.5rem)] font-normal leading-[1.06] tracking-[-0.025em] text-[#f8f7f3]">
              Staff <em className="italic font-normal">Inventory</em>
            </h1>
            <p className="text-[15px] leading-[1.68] text-[#cfd6cf] max-w-[56ch] mt-3">
              Private studio ledger visible only to staff. Quantities decrease automatically as customer orders arrive and restore on cancellations. Default starting amounts are now set between 30 and 60 per item.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isAdmin ? (
              <>
                {unsyncedCount > 0 && (
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkInit()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-[0.02em] text-[#191c19] bg-[#f8f7f3] hover:bg-white rounded-[3px] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${bulkBusy ? 'animate-spin' : ''}`}
                      strokeWidth={1.75}
                    />
                    <span className="tabular-nums">
                      Sync Defaults to Cloud ({unsyncedCount})
                    </span>
                  </button>
                )}
                {belowNewDefaultCount > 0 && (
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkRaiseDefaults()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-[0.02em] text-[#191c19] bg-[#d6c096] hover:bg-[#e3cfa9] rounded-[3px] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <span className="tabular-nums">
                      Apply Higher Amounts ({belowNewDefaultCount})
                    </span>
                  </button>
                )}
                {lowAndOutCount > 0 && (
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkRestock()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-[0.02em] text-[#f8f7f3] border border-[#d6c096]/50 hover:bg-[#f8f7f3]/10 rounded-[3px] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <span className="tabular-nums">
                      Restock Low &amp; Out ({lowAndOutCount})
                    </span>
                  </button>
                )}
                {isOwner && (
                  <button
                    type="button"
                    onClick={onOpenStaffAccess}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium tracking-[0.02em] text-[#f8f7f3] border border-[#f8f7f3]/35 hover:bg-[#f8f7f3]/10 rounded-[3px] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Staff Access</span>
                  </button>
                )}
              </>
            ) : !user ? (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-[0.02em] text-[#191c19] bg-[#f8f7f3] hover:bg-white rounded-[3px] transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Admin Sign-In to Manage Stock</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Hairline-ruled Summary Strip */}
      <section
        aria-label="Inventory summary"
        className="border-b border-[var(--color-line)] bg-[var(--color-surface-elevated)]"
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-10 grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--color-line)]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="py-7 pr-4 text-left hover:bg-[var(--color-surface)]/40 transition-colors cursor-pointer"
          >
            <p className="font-display text-3xl font-normal text-[var(--color-ink)] tabular-nums tracking-[-0.02em]">
              {counts.total}
            </p>
            <p className="text-xs text-[var(--color-ink-muted)] mt-1.5">
              Total menu items
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter('available')}
            className="py-7 pl-4 md:px-8 text-left hover:bg-[var(--color-surface)]/40 transition-colors cursor-pointer"
          >
            <p className="font-display text-3xl font-normal text-[var(--color-accent)] tabular-nums tracking-[-0.02em]">
              {counts.available}
            </p>
            <p className="text-xs text-[var(--color-ink-muted)] mt-1.5">
              Available in stock
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter('low')}
            className="py-7 pr-4 md:px-8 text-left hover:bg-[var(--color-surface)]/40 transition-colors cursor-pointer"
          >
            <p className="font-display text-3xl font-normal text-[var(--color-wheat)] tabular-nums tracking-[-0.02em]">
              {counts.low}
            </p>
            <p className="text-xs text-[var(--color-ink-muted)] mt-1.5">
              Decreasing / Low stock
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter('out')}
            className="py-7 pl-4 md:pl-8 text-left hover:bg-[var(--color-surface)]/40 transition-colors cursor-pointer"
          >
            <p className="font-display text-3xl font-normal text-[var(--color-danger)] tabular-nums tracking-[-0.02em]">
              {counts.out}
            </p>
            <p className="text-xs text-[var(--color-ink-muted)] mt-1.5">
              Out of stock
            </p>
          </button>
        </div>
      </section>

      {/* Main Inventory Ledger */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-10 py-12 sm:py-16">
        {/* Status notice */}
        <div className="mb-8 pb-5 border-b border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--color-ink-muted)]">
          <p>
            {isSyncing
              ? 'Loading live stock ledger from the studio database...'
              : unsyncedCount === items.length && items.length > 0
                ? isAdmin
                  ? 'Showing default par quantities. Click "Sync Defaults to Cloud" above to enable live automatic decrement on customer orders across all devices.'
                  : 'Showing studio default stock levels. Live counts update once the studio owner initializes cloud inventory.'
                : unsyncedCount > 0
                  ? `${syncedCount} of ${items.length} items synced live with Firestore. Click "Sync Defaults to Cloud" to track the remaining ${unsyncedCount}.`
                  : `All ${items.length} items are synced live · Stock decreases automatically when orders are placed.`}
          </p>
          <span className="tabular-nums shrink-0">
            Showing {filteredEntries.length} of {items.length}
          </span>
        </div>

        {/* Filter underline tabs + search & category */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[var(--color-line)] mb-2">
          <div
            role="tablist"
            aria-label="Filter inventory by stock status"
            className="flex items-center gap-6 overflow-x-auto max-w-full pb-1"
          >
            {(
              [
                { key: 'all', label: 'All Items', count: counts.total },
                { key: 'out', label: 'Out of Stock', count: counts.out },
                { key: 'low', label: 'Low / Decreasing', count: counts.low },
                { key: 'available', label: 'Available', count: counts.available },
              ] as const
            ).map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.key)}
                  className={`relative pb-2 text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    active
                      ? 'font-semibold text-[var(--color-ink)]'
                      : 'font-normal text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {tab.label} ({tab.count})
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 right-0 bottom-0 h-[1.5px] bg-[var(--color-ink)] transition-transform duration-200 origin-left ${
                      active ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'All' | MenuCategory)
              }
              aria-label="Filter by category"
              className="h-9 px-0 pr-5 text-[13px] bg-transparent border-b border-[var(--color-line-strong)] focus:border-[var(--color-ink)] text-[var(--color-ink)] rounded-none outline-none cursor-pointer"
            >
              <option value="All">All Categories</option>
              {MENU_CATEGORY_LIST.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="relative w-52 sm:w-56">
              <Search
                className="w-3.5 h-3.5 text-[var(--color-ink-muted)] absolute left-0 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search inventory..."
                aria-label="Search inventory items"
                className="w-full h-9 pl-6 pr-6 text-[13px] bg-transparent border-b border-[var(--color-line-strong)] focus:border-[var(--color-ink)] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 rounded-none outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-0 top-1/2 -translate-y-1/2 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Column Header on desktop */}
        <div className="hidden md:grid grid-cols-12 gap-4 py-3 border-b border-[var(--color-ink)]/70 text-[11px] font-medium tracking-[0.04em] uppercase text-[var(--color-ink-muted)]">
          <div className="col-span-4">Item</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-3">Remaining / Starting</div>
          <div className="col-span-3 text-right">
            {isAdmin ? 'Manage Stock' : 'Quick Action'}
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-display italic text-xl text-[var(--color-ink-muted)] mb-3">
              No items match this inventory view.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setCategoryFilter('All');
                setSearchQuery('');
              }}
              className="text-xs font-medium text-[var(--color-ink)] border-b border-[var(--color-ink)] pb-0.5 cursor-pointer"
            >
              Show all items
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-line)]">
            {filteredEntries.map((entry) => {
              const { item, record, status, soldCount } = entry;
              const isBusy = busyId === item.id;
              const isEditing = editingDraft?.itemId === item.id;
              const pct = Math.min(
                100,
                Math.round((record.stock / Math.max(1, record.initialStock)) * 100)
              );

              const statusColor =
                status === 'out'
                  ? 'text-[var(--color-danger)] font-semibold'
                  : status === 'low'
                    ? 'text-[var(--color-wheat)] font-semibold'
                    : 'text-[var(--color-accent)] font-medium';

              const barColor =
                status === 'out'
                  ? 'bg-[var(--color-danger)]'
                  : status === 'low'
                    ? 'bg-[var(--color-wheat)]'
                    : 'bg-[var(--color-accent)]';

              return (
                <div
                  key={item.id}
                  className="py-4 md:py-5 grid grid-cols-1 md:grid-cols-12 gap-4 md:items-center"
                >
                  {/* Item Info */}
                  <div className="md:col-span-4 min-w-0">
                    <p className="font-display text-[17px] font-normal text-[var(--color-ink)] leading-snug">
                      {item.name}
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 tabular-nums">
                      {item.category} · {formatINR(item.price)}
                      {!record.isSynced ? ' · Default' : ''}
                    </p>
                  </div>

                  {/* Status Label */}
                  <div className="md:col-span-2 flex md:flex-col gap-2 md:gap-0.5 items-baseline">
                    <span className={`text-xs ${statusColor}`}>
                      {STATUS_LABEL[status]}
                    </span>
                    <span className="text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                      {formatRelativeTime(record.updatedAt)}
                    </span>
                  </div>

                  {/* Quantity & Depletion Bar */}
                  <div className="md:col-span-3 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                      <span className="text-[var(--color-ink)] font-medium">
                        {record.stock} / {record.initialStock} left
                      </span>
                      <span className="text-[var(--color-ink-muted)] text-[11px]">
                        {soldCount > 0 ? `−${soldCount} decreased` : `Alert ≤ ${record.lowStockThreshold}`}
                      </span>
                    </div>
                    <div
                      className="w-full h-[3px] bg-[var(--color-line)] rounded-full overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="md:col-span-3 flex flex-wrap md:justify-end items-center gap-2">
                    {isAdmin ? (
                      isEditing && editingDraft ? (
                        <div className="flex flex-wrap items-center justify-end gap-2 w-full">
                          <label className="text-[10px] text-[var(--color-ink-muted)] flex flex-col">
                            Left
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              value={editingDraft.stock}
                              onChange={(e) =>
                                setEditingDraft({
                                  ...editingDraft,
                                  stock: e.target.value,
                                })
                              }
                              className="w-14 h-8 px-1.5 text-xs bg-white border border-[var(--color-line-strong)] rounded-[3px] tabular-nums"
                            />
                          </label>
                          <label className="text-[10px] text-[var(--color-ink-muted)] flex flex-col">
                            Start
                            <input
                              type="number"
                              min={1}
                              max={10000}
                              value={editingDraft.initialStock}
                              onChange={(e) =>
                                setEditingDraft({
                                  ...editingDraft,
                                  initialStock: e.target.value,
                                })
                              }
                              className="w-14 h-8 px-1.5 text-xs bg-white border border-[var(--color-line-strong)] rounded-[3px] tabular-nums"
                            />
                          </label>
                          <label className="text-[10px] text-[var(--color-ink-muted)] flex flex-col">
                            Low
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={editingDraft.lowStockThreshold}
                              onChange={(e) =>
                                setEditingDraft({
                                  ...editingDraft,
                                  lowStockThreshold: e.target.value,
                                })
                              }
                              className="w-12 h-8 px-1.5 text-xs bg-white border border-[var(--color-line-strong)] rounded-[3px] tabular-nums"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSaveDraft()}
                            className="h-8 px-3 text-[11px] font-medium text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] cursor-pointer mt-3.5"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingDraft(null)}
                            className="h-8 px-2 text-[11px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer mt-3.5"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="inline-flex items-center border border-[var(--color-line-strong)] bg-white rounded-[3px]">
                            <button
                              type="button"
                              disabled={isBusy || record.stock <= 0}
                              onClick={() => void handleStepStock(entry, -1)}
                              aria-label={`Decrease stock for ${item.name}`}
                              className="w-8 h-8 inline-flex items-center justify-center text-[var(--color-ink)] hover:bg-[var(--color-surface)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold tabular-nums text-[var(--color-ink)]">
                              {record.stock}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleStepStock(entry, 1)}
                              aria-label={`Increase stock for ${item.name}`}
                              className="w-8 h-8 inline-flex items-center justify-center text-[var(--color-ink)] hover:bg-[var(--color-surface)] disabled:opacity-35 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              setEditingDraft({
                                itemId: item.id,
                                stock: String(record.stock),
                                initialStock: String(record.initialStock),
                                lowStockThreshold: String(record.lowStockThreshold),
                              })
                            }
                            className="h-8 px-2.5 text-[11px] font-medium border border-[var(--color-line)] hover:border-[var(--color-line-strong)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] rounded-[3px] cursor-pointer"
                          >
                            Edit
                          </button>

                          {status !== 'available' ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleQuickSet(entry, record.initialStock)
                              }
                              className="h-8 px-2.5 text-[11px] font-medium text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] cursor-pointer whitespace-nowrap"
                            >
                              Restock
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleQuickSet(entry, 0)}
                              className="h-8 px-2.5 text-[11px] text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] rounded-[3px] cursor-pointer whitespace-nowrap"
                            >
                              Mark Out
                            </button>
                          )}
                        </>
                      )
                    ) : status === 'out' ? (
                      <span className="text-xs italic font-display text-[var(--color-ink-muted)]">
                        Sold out for now
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onAddToCart(item, item.variants[0], 1)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-[11.5px] font-medium border border-[var(--color-line-strong)] bg-transparent text-[var(--color-ink)] hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-[#f8f7f3] rounded-[3px] transition-colors cursor-pointer min-h-[32px]"
                      >
                        <Plus className="w-3 h-3" strokeWidth={1.75} />
                        <span>Add to Bag</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
