import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, LogIn, Plus, Search, Trash2, X } from 'lucide-react';
import { AddMenuItemModal } from './components/AddMenuItemModal';
import { CartDrawer } from './components/CartDrawer';
import { AppTab, Header } from './components/Header';
import { InventoryTab } from './components/InventoryTab';
import { OrderHistoryModal } from './components/OrderHistoryModal';
import { ProductModal } from './components/ProductModal';
import { SafeImage } from './components/SafeImage';
import { StaffAccessModal } from './components/StaffAccessModal';
import { useAuth } from './context/AuthContext';
import {
  BAKERY_INFO,
  CATEGORIES,
  getTodayWeekday,
  MENU_CATALOG_ITEMS,
  MENU_CATEGORY_LIST,
  WEEKDAYS,
  WEEKLY_SPECIALS_SCHEDULE,
} from './data/bakeryData';
import {
  applyHigherDefaultInventory,
  createCustomMenuItem,
  createOrderInFirestore,
  deleteOrderById,
  fetchCustomMenuItems,
  initializeInventoryDefaults,
  removeCustomMenuItem,
  restockAllLowAndOut,
  subscribeToInventory,
  subscribeToOrders,
  updateOrderStatus,
  upsertInventoryItem,
} from './lib/bakeryService';
import { getStockStatus, resolveItemInventory } from './lib/inventoryUtils';
import {
  BakeryItem,
  CartItem,
  InventoryRecord,
  MenuCategory,
  OrderStatus,
  ProductVariant,
  SavedOrder,
  Weekday,
} from './types/bakery';
import { formatINR } from './utils/currency';

const STORAGE_CART_KEY = 'the_cheesecake_studio_cart_v2';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const { user, authReady, isAdmin, signInWithGoogle } = useAuth();
  const todayWeekday = useMemo(() => getTodayWeekday(), []);
  const [activeTab, setActiveTab] = useState<AppTab>('storefront');
  const [selectedDay, setSelectedDay] = useState<Weekday>(todayWeekday);
  const [selectedCategory, setSelectedCategory] = useState<'All' | MenuCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartItem[]>(() =>
    loadFromStorage<CartItem[]>(STORAGE_CART_KEY, [])
  );
  const [savedOrders, setSavedOrders] = useState<SavedOrder[]>([]);
  const [customItems, setCustomItems] = useState<BakeryItem[]>([]);
  const [syncedInventory, setSyncedInventory] = useState<Record<string, InventoryRecord>>({});
  const [isInventorySyncing, setIsInventorySyncing] = useState(true);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isStaffOpen, setIsStaffOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<{
    item: BakeryItem;
    canOrder: boolean;
    remainingQty?: number;
  } | null>(null);

  const [copiedAddress, setCopiedAddress] = useState(false);
  const [toast, setToast] = useState<{ message: string; visible: boolean } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    let active = true;
    fetchCustomMenuItems()
      .then((items) => {
        if (active) setCustomItems(items);
      })
      .catch(() => {
        if (active) showToast('Could not load studio additions right now');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user || !isAdmin) {
      setSyncedInventory({});
      setIsInventorySyncing(false);
      setActiveTab((prev) => (prev === 'inventory' ? 'storefront' : prev));
      return;
    }
    setIsInventorySyncing(true);
    const unsubscribe = subscribeToInventory(
      (records) => {
        setSyncedInventory(records);
        setIsInventorySyncing(false);
      },
      () => {
        setIsInventorySyncing(false);
      }
    );
    return unsubscribe;
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setSavedOrders([]);
      return;
    }
    const unsubscribe = subscribeToOrders(user.uid, isAdmin, (orders) => {
      setSavedOrders(orders);
    });
    return unsubscribe;
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  function showToast(message: string) {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, visible: true });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }

  const orderedCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const order of savedOrders) {
      if (order.status === 'cancelled') continue;
      for (const oi of order.items) {
        counts[oi.itemId] = (counts[oi.itemId] ?? 0) + oi.quantity;
      }
    }
    return counts;
  }, [savedOrders]);

  const reservedCounts = useMemo(() => {
    const counts: Record<string, number> = { ...orderedCounts };
    for (const ci of cart) {
      counts[ci.itemId] = (counts[ci.itemId] ?? 0) + ci.quantity;
    }
    return counts;
  }, [cart, orderedCounts]);

  const allMenuItems = useMemo(
    () => [...customItems, ...MENU_CATALOG_ITEMS],
    [customItems]
  );

  const inventoryById = useMemo(() => {
    const map: Record<string, InventoryRecord> = {};
    if (!isAdmin) return map;
    for (const item of allMenuItems) {
      map[item.id] = resolveItemInventory(item, syncedInventory, savedOrders);
    }
    return map;
  }, [isAdmin, allMenuItems, syncedInventory, savedOrders]);

  const syncedCount = useMemo(
    () =>
      isAdmin
        ? allMenuItems.filter((item) => Boolean(syncedInventory[item.id])).length
        : 0,
    [isAdmin, allMenuItems, syncedInventory]
  );

  const outOrLowCount = useMemo(() => {
    if (!isAdmin) return 0;
    let count = 0;
    for (const item of allMenuItems) {
      const rec = inventoryById[item.id];
      if (!rec) continue;
      const status = getStockStatus(rec.stock, rec.lowStockThreshold);
      if (status === 'low' || status === 'out') count += 1;
    }
    return count;
  }, [isAdmin, allMenuItems, inventoryById]);

  function getRemainingForSpecial(item: BakeryItem): number | undefined {
    if (isAdmin) {
      const rec = inventoryById[item.id];
      if (rec) {
        const inCartQty = cart
          .filter((ci) => ci.itemId === item.id)
          .reduce((sum, ci) => sum + ci.quantity, 0);
        return Math.max(0, rec.stock - inCartQty);
      }
    }
    if (typeof item.batchLimit !== 'number') return undefined;
    const reserved = reservedCounts[item.id] ?? 0;
    return Math.max(0, item.batchLimit - reserved);
  }

  function handleAddToCart(
    item: BakeryItem,
    variant: ProductVariant = item.variants[0],
    quantity = 1
  ) {
    const cartKey = `${item.id}::${variant.id}`;
    const unitPrice = item.price + variant.priceDelta;
    const effectiveInv = isAdmin ? inventoryById[item.id] : undefined;
    const maxForItem = effectiveInv
      ? effectiveInv.stock
      : typeof item.batchLimit === 'number'
        ? Math.max(0, item.batchLimit - (orderedCounts[item.id] ?? 0))
        : undefined;

    if (typeof maxForItem === 'number') {
      if (maxForItem <= 0) {
        showToast(`${item.name} is currently out of stock`);
        return;
      }
      const currentInCart = cart
        .filter((ci) => ci.itemId === item.id)
        .reduce((sum, ci) => sum + ci.quantity, 0);
      if (currentInCart >= maxForItem) {
        showToast(`All remaining ${item.name} are already in your bag`);
        return;
      }
    }

    setCart((prev) => {
      const existing = prev.find((ci) => ci.cartKey === cartKey);
      const otherVariantsInCart = prev
        .filter((ci) => ci.itemId === item.id && ci.cartKey !== cartKey)
        .reduce((sum, ci) => sum + ci.quantity, 0);
      const allowedForThisKey =
        typeof maxForItem === 'number'
          ? Math.max(0, maxForItem - otherVariantsInCart)
          : undefined;

      if (existing) {
        const rawNext = existing.quantity + quantity;
        const nextQty =
          typeof allowedForThisKey === 'number'
            ? Math.min(allowedForThisKey, rawNext)
            : rawNext;
        return prev.map((ci) =>
          ci.cartKey === cartKey ? { ...ci, quantity: nextQty } : ci
        );
      }

      const initialQty =
        typeof allowedForThisKey === 'number'
          ? Math.min(allowedForThisKey, quantity)
          : quantity;

      return [
        ...prev,
        {
          cartKey,
          itemId: item.id,
          name: item.name,
          category: item.category,
          variantId: variant.id,
          variantLabel: variant.label,
          unitPrice,
          quantity: initialQty,
          image: item.image,
          batchLimit: maxForItem,
        },
      ];
    });

    const labelSuffix = item.variants.length > 1 ? ` (${variant.label})` : '';
    showToast(`Added ${item.name}${labelSuffix} to bag`);
  }

  function handleUpdateQuantity(cartKey: string, nextQty: number) {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((ci) => ci.cartKey !== cartKey));
      return;
    }
    setCart((prev) =>
      prev.map((ci) => {
        if (ci.cartKey !== cartKey) return ci;
        const clamped =
          typeof ci.batchLimit === 'number'
            ? Math.min(ci.batchLimit, nextQty)
            : nextQty;
        return { ...ci, quantity: clamped };
      })
    );
  }

  function handleRemoveItem(cartKey: string) {
    setCart((prev) => prev.filter((ci) => ci.cartKey !== cartKey));
  }

  async function handlePlaceOrder(order: SavedOrder): Promise<SavedOrder> {
    if (!user) {
      throw new Error('Please sign in with Google to place an order.');
    }
    const saved = await createOrderInFirestore(order, user.uid);
    setCart([]);
    return saved;
  }

  async function handleSaveCustomItem(newItem: BakeryItem): Promise<void> {
    if (!user || !isAdmin) {
      throw new Error('Only studio admins can add menu items.');
    }
    const saved = await createCustomMenuItem(newItem, user.uid);
    setCustomItems((prev) => [saved, ...prev]);
    setSelectedCategory('All');
    showToast(`Added ${saved.name} to the menu`);
  }

  async function handleDeleteCustomItem(itemId: string): Promise<void> {
    if (!isAdmin) return;
    const target = customItems.find((ci) => ci.id === itemId);
    try {
      await removeCustomMenuItem(itemId);
      setCustomItems((prev) => prev.filter((ci) => ci.id !== itemId));
      setCart((prev) => prev.filter((ci) => ci.itemId !== itemId));
      if (activeProduct?.item.id === itemId) setActiveProduct(null);
      if (target) showToast(`Removed ${target.name} from menu`);
    } catch {
      showToast('Could not remove menu item right now');
    }
  }

  async function handleUpdateOrderStatus(
    orderId: string,
    status: OrderStatus
  ): Promise<void> {
    await updateOrderStatus(orderId, status);
    showToast(
      status === 'cancelled'
        ? 'Order cancelled · Inventory restored'
        : `Order marked ${status}`
    );
  }

  async function handleDeleteOrder(orderId: string): Promise<void> {
    await deleteOrderById(orderId);
    showToast('Order removed');
  }

  async function handleUpdateInventoryStock(
    itemId: string,
    stock: number,
    initialStock: number,
    lowStockThreshold: number
  ): Promise<void> {
    if (!isAdmin) return;
    await upsertInventoryItem(itemId, stock, initialStock, lowStockThreshold);
    const target = allMenuItems.find((i) => i.id === itemId);
    showToast(
      target
        ? `${target.name} stock updated to ${stock}`
        : `Stock updated to ${stock}`
    );
  }

  async function handleInitializeInventory(): Promise<void> {
    if (!isAdmin) return;
    const created = await initializeInventoryDefaults(allMenuItems, syncedInventory);
    showToast(
      created > 0
        ? `Synced ${created} items to live inventory`
        : 'All items are already synced'
    );
  }

  async function handleApplyHigherDefaults(): Promise<void> {
    if (!isAdmin) return;
    const updated = await applyHigherDefaultInventory(allMenuItems, syncedInventory);
    showToast(
      updated > 0
        ? `Raised starting stock levels across ${updated} items`
        : 'All items are already at higher amounts'
    );
  }

  async function handleRestockLowAndOut(): Promise<void> {
    if (!isAdmin) return;
    const restocked = await restockAllLowAndOut(allMenuItems, syncedInventory);
    showToast(
      restocked > 0
        ? `Restocked ${restocked} low / out-of-stock items`
        : 'All items are already well stocked'
    );
  }

  function handleSelectTab(tab: AppTab, hash?: string) {
    if (tab === 'inventory' && !isAdmin) {
      setActiveTab('storefront');
      return;
    }
    setActiveTab(tab);
    if (tab === 'inventory') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.setTimeout(() => {
      const target = document.querySelector(hash);
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  }

  async function handleCopyAddress() {
    try {
      await navigator.clipboard.writeText(BAKERY_INFO.address);
      setCopiedAddress(true);
      window.setTimeout(() => setCopiedAddress(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  const totalCartCount = cart.reduce((sum, ci) => sum + ci.quantity, 0);
  const currentSchedule = WEEKLY_SPECIALS_SCHEDULE[selectedDay];
  const isViewingToday = selectedDay === todayWeekday;

  const displayedDailySpecials = useMemo(() => {
    if (!isViewingToday) return currentSchedule.items;
    const customSpecials = customItems.filter((item) => item.isDailySpecial);
    return [...customSpecials, ...currentSchedule.items];
  }, [isViewingToday, currentSchedule.items, customItems]);

  // displayedDailySpecials already depends on allMenuItems above

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allMenuItems.filter((item) => {
      const matchesCat =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.shortDescription.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [allMenuItems, selectedCategory, searchQuery]);

  // Group filtered menu items by category so the studio menu reads like a printed patisserie booklet
  const groupedMenu = useMemo(() => {
    const order =
      selectedCategory === 'All' ? MENU_CATEGORY_LIST : [selectedCategory];
    return order
      .map((cat) => ({
        category: cat,
        items: filteredMenu.filter((item) => item.category === cat),
      }))
      .filter((group) => group.items.length > 0);
  }, [filteredMenu, selectedCategory]);

  // Category counts for the hero menu index card
  const categoryCounts = useMemo(() => {
    const map = {} as Record<MenuCategory, number>;
    for (const cat of MENU_CATEGORY_LIST) {
      map[cat] = allMenuItems.filter((i) => i.category === cat).length;
    }
    return map;
  }, [allMenuItems]);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <Header
        cartCount={totalCartCount}
        activeTab={isAdmin ? activeTab : 'storefront'}
        isStaff={isAdmin}
        outOrLowCount={outOrLowCount}
        onSelectTab={handleSelectTab}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {isAdmin && activeTab === 'inventory' ? (
        <main className="flex-1 flex flex-col">
          <InventoryTab
            items={allMenuItems}
            inventoryById={inventoryById}
            syncedCount={syncedCount}
            isSyncing={isInventorySyncing}
            onBackToStorefront={() => handleSelectTab('storefront')}
            onUpdateStock={handleUpdateInventoryStock}
            onInitializeAll={handleInitializeInventory}
            onApplyHigherDefaults={handleApplyHigherDefaults}
            onRestockLowAndOut={handleRestockLowAndOut}
            onOpenStaffAccess={() => setIsStaffOpen(true)}
            onAddToCart={handleAddToCart}
          />
        </main>
      ) : (
      <main className="flex-1">
        {/* Section 1: Atmospheric Editorial Hero */}
        <section className="relative w-full bg-[#18271f] text-[#f8f7f3] overflow-hidden border-b border-[#d6c096]/20">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_18%_25%,rgba(214,192,150,0.14),transparent_48%),radial-gradient(circle_at_84%_80%,rgba(255,255,255,0.05),transparent_44%)]"
          />

          <div className="relative max-w-[1280px] mx-auto px-5 sm:px-10 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between gap-10 animate-subtle-rise">
              <div>
                <p className="text-[13px] tracking-[0.04em] text-[#d6c096] mb-5 flex flex-wrap items-center gap-2.5">
                  <span>The Cheesecake Studio</span>
                  <span aria-hidden="true" className="opacity-50">·</span>
                  <span>Today’s Bake: {todayWeekday}</span>
                </p>

                <h1 className="font-display text-[clamp(2.6rem,5.2vw,4.5rem)] font-normal leading-[1.04] tracking-[-0.025em] text-[#f8f7f3] text-balance mb-6">
                  Velvety <em className="italic font-normal">cheesecakes</em>, burnt basque &amp; handcrafted desserts.
                </h1>

                <p className="text-[15px] sm:text-base leading-[1.7] text-[#cfd6cf] max-w-[52ch] mb-9">
                  Explore chilled no-bake cheesecakes, caramelized burnt basque slices, fudgy brownies, Italian tiramisu, tres leches, keepsake cookie tins, and crispy Arabian kunafa—available for same-day pickup and local delivery.
                </p>

                <div className="flex flex-wrap items-center gap-6">
                  <a
                    href="#menu"
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 text-[13px] font-medium tracking-[0.02em] text-[#191c19] bg-[#f8f7f3] hover:bg-white rounded-[3px] transition-colors duration-200 whitespace-nowrap shrink-0"
                  >
                    <span>Browse Full Menu</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                  </a>
                  <a
                    href="#specials"
                    className="text-[13px] font-medium tracking-[0.02em] text-[#f4f2ec] border-b border-[#f4f2ec]/50 hover:border-[#f4f2ec] pb-1 transition-colors whitespace-nowrap shrink-0"
                  >
                    View Today’s Specials
                  </a>
                </div>
              </div>

              <p className="text-xs tracking-[0.02em] text-[#bfc8c0] tabular-nums">
                Open daily from 11:00 AM · Free local delivery on orders over{' '}
                {formatINR(BAKERY_INFO.freeDeliveryThreshold)}
              </p>
            </div>

            {/* Crisp right-side Menu Index Plate */}
            <div className="lg:col-span-5 bg-[#f8f7f3] text-[var(--color-ink)] rounded-[3px] p-7 sm:p-9 flex flex-col justify-between">
              <div>
                <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[var(--color-line)] mb-4">
                  <p className="font-display italic text-xl text-[var(--color-ink)]">
                    Studio Menu Index
                  </p>
                  <span className="text-xs text-[var(--color-ink-muted)] tabular-nums">
                    {allMenuItems.length} items
                  </span>
                </div>

                <ul className="divide-y divide-[var(--color-line)]">
                  {MENU_CATEGORY_LIST.map((cat) => (
                    <li key={cat}>
                      <a
                        href="#menu"
                        onClick={() => {
                          setSelectedCategory(cat);
                          setSearchQuery('');
                        }}
                        className="group py-2.5 flex items-center justify-between gap-4 text-sm text-[var(--color-ink)] hover:text-[var(--color-accent)] transition-colors"
                      >
                        <span className="font-medium group-hover:translate-x-0.5 transition-transform duration-150">
                          {cat}
                        </span>
                        <span className="text-xs text-[var(--color-ink-muted)] tabular-nums">
                          {categoryCounts[cat]}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="pt-4 mt-4 border-t border-[var(--color-line)] text-xs text-[var(--color-ink-muted)]">
                Click any category to jump straight to prices &amp; sizes.
              </p>
            </div>
          </div>
        </section>

        {/* Quiet hairline-ruled editorial pillar strip */}
        <section
          aria-label="Bakery highlights"
          className="border-b border-[var(--color-line)] bg-[var(--color-surface-elevated)]"
        >
          <div className="max-w-[1280px] mx-auto px-5 sm:px-10 grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--color-line)]">
            <div className="py-7 sm:py-8 pr-4">
              <p className="font-display text-2xl sm:text-[26px] font-normal text-[var(--color-ink)] tabular-nums tracking-[-0.015em]">
                11:00 AM
              </p>
              <p className="text-xs text-[var(--color-ink-muted)] mt-1.5 tracking-[0.01em]">
                Fresh counter set daily
              </p>
            </div>
            <div className="py-7 sm:py-8 pl-4 md:px-8">
              <p className="font-display text-2xl sm:text-[26px] font-normal text-[var(--color-ink)] tabular-nums tracking-[-0.015em]">
                {allMenuItems.length} Items
              </p>
              <p className="text-xs text-[var(--color-ink-muted)] mt-1.5 tracking-[0.01em]">
                Across 8 dessert collections
              </p>
            </div>
            <div className="py-7 sm:py-8 pr-4 md:px-8">
              <p className="font-display text-2xl sm:text-[26px] font-normal text-[var(--color-ink)] tracking-[-0.015em]">
                From {formatINR(59)}
              </p>
              <p className="text-xs text-[var(--color-ink-muted)] mt-1.5 tracking-[0.01em]">
                Single slices, tubs &amp; gift boxes
              </p>
            </div>
            <div className="py-7 sm:py-8 pl-4 md:pl-8">
              <p className="font-display text-2xl sm:text-[26px] font-normal text-[var(--color-ink)] tracking-[-0.015em]">
                Same-Day
              </p>
              <p className="text-xs text-[var(--color-ink-muted)] mt-1.5 tracking-[0.01em]">
                Counter pickup &amp; local delivery
              </p>
            </div>
          </div>
        </section>

        {/* Section 2: Daily Specials */}
        <section
          id="specials"
          className="scroll-mt-20 max-w-[1280px] mx-auto px-5 sm:px-10 py-20 sm:py-24"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-8 border-b border-[var(--color-line)] mb-12">
            <div>
              <p className="text-xs font-medium tracking-[0.04em] text-[var(--color-wheat)] mb-3">
                {isViewingToday
                  ? `Featured Today · ${selectedDay}`
                  : `Previewing Weekly Lineup · ${selectedDay}`}
              </p>
              <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-normal tracking-[-0.025em] text-[var(--color-ink)] leading-[1.08] text-balance">
                Daily <em className="italic font-normal">Specials</em>
              </h2>
              <p className="text-[15px] text-[var(--color-ink-muted)] mt-3 max-w-[56ch] leading-relaxed">
                {currentSchedule.note}
              </p>
            </div>

            {/* Minimal underline weekday selector */}
            <div
              role="tablist"
              aria-label="Choose weekday specials"
              className="flex items-center gap-5 sm:gap-6 overflow-x-auto max-w-full pb-1"
            >
              {WEEKDAYS.map((day) => {
                const active = day === selectedDay;
                const isToday = day === todayWeekday;
                return (
                  <button
                    key={day}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedDay(day)}
                    className={`relative pb-2 text-[13px] tracking-[0.02em] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'font-semibold text-[var(--color-ink)]'
                        : 'font-normal text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    <span>
                      {day.slice(0, 3)}
                      {isToday ? ' · Today' : ''}
                    </span>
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
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-10">
            {displayedDailySpecials.map((item, idx) => {
              const remaining = isViewingToday
                ? getRemainingForSpecial(item)
                : undefined;
              const soldOut = typeof remaining === 'number' && remaining <= 0;
              const editorialIndex = String(idx + 1).padStart(2, '0');
              const isDarkPlate = idx % 2 === 1;

              return (
                <article
                  key={`${selectedDay}-${item.id}`}
                  className="group flex flex-col justify-between bg-[var(--color-surface-elevated)] border border-[var(--color-line)] rounded-[3px] overflow-hidden"
                >
                  {item.image ? (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveProduct({
                          item: { ...item, dailySpecialDay: selectedDay },
                          canOrder: isViewingToday,
                          remainingQty: remaining,
                        })
                      }
                      className="block w-full aspect-[4/3] bg-[var(--color-surface)] overflow-hidden cursor-pointer"
                      aria-label={`View details for ${item.name}`}
                    >
                      <SafeImage
                        src={item.image}
                        alt={item.imageAlt ?? item.name}
                        fallbackLabel={item.name}
                        className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                      />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveProduct({
                          item: { ...item, dailySpecialDay: selectedDay },
                          canOrder: isViewingToday,
                          remainingQty: remaining,
                        })
                      }
                      className={`w-full p-7 text-left flex flex-col justify-between min-h-[168px] transition-colors duration-200 cursor-pointer ${
                        isDarkPlate
                          ? 'bg-[#1a2b22] text-[#f8f7f3]'
                          : 'bg-[var(--color-surface)] text-[var(--color-ink)]'
                      }`}
                      aria-label={`View details for ${item.name}`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.04em] opacity-75 tabular-nums">
                        <span>{item.category}</span>
                        <span className="font-mono">{editorialIndex}</span>
                      </div>

                      <div className="pt-8">
                        <p className="font-display italic text-[26px] leading-tight tracking-[-0.015em]">
                          {formatINR(item.price)}
                        </p>
                        <p className="text-xs opacity-75 mt-1">
                          {item.variants.length > 1
                            ? item.variants
                                .map((v) => `${v.label} ${formatINR(item.price + v.priceDelta)}`)
                                .join(' · ')
                            : item.weight ?? 'Limited batch'}
                        </p>
                      </div>
                    </button>
                  )}

                  <div className="flex-1 p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)] mb-2 tabular-nums">
                        <span>Ready {item.bakeTime}</span>
                        {isViewingToday && typeof remaining === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                soldOut
                                  ? 'text-[var(--color-danger)] font-medium'
                                  : remaining <= 5
                                    ? 'text-[var(--color-wheat)] font-medium'
                                    : ''
                              }
                            >
                              {soldOut ? 'Sold out' : `${remaining} remaining`}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between gap-3 mb-2">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveProduct({
                              item: { ...item, dailySpecialDay: selectedDay },
                              canOrder: isViewingToday,
                              remainingQty: remaining,
                            })
                          }
                          className="font-display text-[21px] font-normal tracking-[-0.015em] text-[var(--color-ink)] text-left leading-snug hover:opacity-75 transition-opacity cursor-pointer"
                        >
                          {item.name}
                        </button>
                        {item.image && (
                          <span className="text-[15px] font-medium text-[var(--color-ink)] tabular-nums shrink-0">
                            {formatINR(item.price)}
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed mb-5">
                        {item.shortDescription}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-4 border-t border-[var(--color-line)]">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveProduct({
                            item: { ...item, dailySpecialDay: selectedDay },
                            canOrder: isViewingToday,
                            remainingQty: remaining,
                          })
                        }
                        className="text-xs font-medium tracking-[0.02em] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] border-b border-transparent hover:border-[var(--color-ink)] pb-0.5 transition-colors cursor-pointer"
                      >
                        Options &amp; Notes
                      </button>

                      {isViewingToday ? (
                        <button
                          type="button"
                          disabled={soldOut}
                          onClick={() => handleAddToCart(item, item.variants[0], 1)}
                          className="px-4 py-2 text-xs font-medium tracking-[0.02em] text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-40 rounded-[3px] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed min-h-[36px]"
                        >
                          {soldOut ? 'Sold Out' : 'Add to Bag'}
                        </button>
                      ) : (
                        <span className="text-xs italic font-display text-[var(--color-ink-muted)] whitespace-nowrap">
                          {selectedDay} special
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Section 3: Complete Studio Menu Ledger */}
        <section
          id="menu"
          className="scroll-mt-20 border-t border-[var(--color-line)] bg-[var(--color-surface-elevated)]"
        >
          <div className="max-w-[1280px] mx-auto px-5 sm:px-10 py-20 sm:py-24">
            <div className="flex flex-col gap-8 pb-8 border-b border-[var(--color-line)] mb-12">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                <div>
                  <p className="text-xs font-medium tracking-[0.04em] text-[var(--color-ink-muted)] mb-3">
                    Full Price List · Indian Rupees (₹)
                  </p>
                  <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-normal tracking-[-0.025em] text-[var(--color-ink)] leading-[1.08]">
                    Studio <em className="italic font-normal">Menu</em>
                  </h2>
                  <p className="text-[15px] text-[var(--color-ink-muted)] mt-3 max-w-[54ch] leading-relaxed">
                    Tap any size button to add straight to your order bag, or open an item for full ingredients and allergens.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0">
                  {/* Minimal underline search input */}
                  <div className="relative w-56 sm:w-60">
                    <Search
                      className="w-3.5 h-3.5 text-[var(--color-ink-muted)] absolute left-0 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Biscoff, Kunafa, Oreo..."
                      aria-label="Search studio menu"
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

                  {isAdmin ? (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setIsHistoryOpen(true)}
                        className="text-xs font-medium tracking-[0.02em] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] border-b border-[var(--color-line-strong)] pb-0.5 whitespace-nowrap cursor-pointer tabular-nums"
                      >
                        Studio Orders ({savedOrders.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddItemOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium tracking-[0.02em] text-[var(--color-ink)] bg-transparent border border-[var(--color-line-strong)] hover:bg-[var(--color-accent)] hover:border-[var(--color-accent)] hover:text-[#f8f7f3] rounded-[3px] transition-colors duration-200 whitespace-nowrap cursor-pointer min-h-[36px]"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Add Menu Item</span>
                      </button>
                    </div>
                  ) : !user ? (
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.02em] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] border-b border-transparent hover:border-[var(--color-line-strong)] pb-0.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Sign In</span>
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Scrollable category underline tabs */}
              <div
                role="tablist"
                aria-label="Filter menu by category"
                className="flex items-center gap-5 sm:gap-6 overflow-x-auto max-w-full pb-1"
              >
                {CATEGORIES.map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(category)}
                      className={`relative pb-2 text-[13px] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'font-semibold text-[var(--color-ink)]'
                          : 'font-normal text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {category}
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
            </div>

            {groupedMenu.length === 0 ? (
              <div className="py-16 text-center">
                <p className="font-display italic text-xl text-[var(--color-ink-muted)] mb-3">
                  Nothing on the menu matches “{searchQuery}”.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="text-xs font-medium tracking-[0.02em] text-[var(--color-ink)] border-b border-[var(--color-ink)] pb-0.5 cursor-pointer"
                >
                  View full menu
                </button>
              </div>
            ) : (
              <div className="space-y-16">
                {groupedMenu.map(({ category, items }) => (
                  <div key={category}>
                    <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-[var(--color-ink)]/80 mb-2">
                      <h3 className="font-display text-2xl sm:text-[28px] font-normal tracking-[-0.02em] text-[var(--color-ink)]">
                        {category}
                      </h3>
                      <span className="text-xs text-[var(--color-ink-muted)] tabular-nums">
                        {items.length} {items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-14">
                      {items.map((item) => {
                        const hasMultipleVariants = item.variants.length > 1;
                        const defaultCartKey = `${item.id}::${item.variants[0]?.id ?? ''}`;
                        const inCartSingle = cart.find(
                          (ci) => ci.cartKey === defaultCartKey
                        );
                        const inv = isAdmin ? inventoryById[item.id] : undefined;
                        const invStatus = inv
                          ? getStockStatus(inv.stock, inv.lowStockThreshold)
                          : 'available';
                        const isOutOfStock = Boolean(isAdmin && inv?.isSynced && invStatus === 'out');
                        const isLowStock = Boolean(isAdmin && inv?.isSynced && invStatus === 'low');

                        return (
                          <div
                            key={item.id}
                            className="py-5 border-b border-[var(--color-line)] flex items-start justify-between gap-5"
                          >
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              {item.image && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveProduct({
                                      item,
                                      canOrder: !isOutOfStock,
                                      remainingQty: inv?.isSynced ? inv.stock : undefined,
                                    })
                                  }
                                  className="w-16 h-16 rounded-[3px] overflow-hidden shrink-0 bg-[var(--color-surface)] cursor-pointer mt-0.5"
                                  aria-label={`View ${item.name}`}
                                >
                                  <SafeImage
                                    src={item.image}
                                    alt={item.imageAlt ?? item.name}
                                    fallbackLabel={item.name}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              )}

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mb-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveProduct({
                                        item,
                                        canOrder: !isOutOfStock,
                                        remainingQty: inv?.isSynced ? inv.stock : undefined,
                                      })
                                    }
                                    className="font-display text-[18px] font-normal tracking-[-0.01em] text-[var(--color-ink)] text-left hover:opacity-75 transition-opacity cursor-pointer"
                                  >
                                    {item.name}
                                  </button>
                                  {item.weight && !hasMultipleVariants && (
                                    <span className="text-[11px] text-[var(--color-ink-muted)]">
                                      · {item.weight}
                                    </span>
                                  )}
                                  {isOutOfStock && (
                                    <span className="text-[11px] font-semibold text-[var(--color-danger)]">
                                      · Out of stock
                                    </span>
                                  )}
                                  {isLowStock && inv && (
                                    <span className="text-[11px] font-medium text-[var(--color-wheat)] tabular-nums">
                                      · Only {inv.stock} left
                                    </span>
                                  )}
                                </div>
                                <p className="text-[13px] text-[var(--color-ink-muted)] leading-relaxed max-w-[44ch]">
                                  {item.shortDescription}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-2 shrink-0 pt-0.5">
                              {hasMultipleVariants ? (
                                <div className="flex flex-col items-end gap-1.5">
                                  {item.variants.map((variant) => {
                                    const vPrice = item.price + variant.priceDelta;
                                    const vKey = `${item.id}::${variant.id}`;
                                    const vInCart = cart.find(
                                      (ci) => ci.cartKey === vKey
                                    );
                                    return (
                                      <button
                                        key={variant.id}
                                        type="button"
                                        disabled={isOutOfStock}
                                        onClick={() =>
                                          handleAddToCart(item, variant, 1)
                                        }
                                        className={`inline-flex items-center justify-between gap-2.5 px-2.5 py-1.5 text-[11.5px] font-medium rounded-[3px] border transition-colors whitespace-nowrap min-h-[30px] tabular-nums ${
                                          isOutOfStock
                                            ? 'border-[var(--color-line)] text-[var(--color-ink-muted)] opacity-50 cursor-not-allowed'
                                            : vInCart
                                              ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[#f8f7f3] hover:bg-[var(--color-accent-hover)] cursor-pointer'
                                              : 'border-[var(--color-line-strong)] bg-transparent text-[var(--color-ink)] hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-[#f8f7f3] cursor-pointer'
                                        }`}
                                      >
                                        <span>{variant.label}</span>
                                        <span className="font-semibold">
                                          {formatINR(vPrice)}
                                        </span>
                                        {isOutOfStock ? (
                                          <span className="opacity-80">Out</span>
                                        ) : vInCart ? (
                                          <span className="opacity-90">
                                            ({vInCart.quantity})
                                          </span>
                                        ) : (
                                          <Plus
                                            className="w-3 h-3 opacity-70"
                                            strokeWidth={1.75}
                                          />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : (
                                <>
                                  <span className="text-[15px] font-medium text-[var(--color-ink)] tabular-nums">
                                    {formatINR(item.price)}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isOutOfStock}
                                    onClick={() =>
                                      handleAddToCart(item, item.variants[0], 1)
                                    }
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-[11.5px] font-medium tracking-[0.02em] rounded-[3px] border transition-colors whitespace-nowrap min-h-[32px] ${
                                      isOutOfStock
                                        ? 'border-[var(--color-line)] text-[var(--color-ink-muted)] opacity-50 cursor-not-allowed'
                                        : inCartSingle
                                          ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[#f8f7f3] hover:bg-[var(--color-accent-hover)] cursor-pointer'
                                          : 'border-[var(--color-line-strong)] bg-transparent text-[var(--color-ink)] hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-[#f8f7f3] cursor-pointer'
                                    }`}
                                  >
                                    {isOutOfStock ? (
                                      <span>Out of Stock</span>
                                    ) : inCartSingle ? (
                                      <span className="tabular-nums">
                                        In Bag ({inCartSingle.quantity}) +
                                      </span>
                                    ) : (
                                      <>
                                        <Plus className="w-3 h-3" strokeWidth={1.75} />
                                        <span>Add</span>
                                      </>
                                    )}
                                  </button>
                                </>
                              )}

                              {isAdmin && item.isCustom && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteCustomItem(item.id)}
                                  className="inline-flex items-center gap-1 text-[11px] text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] transition-colors cursor-pointer pt-0.5"
                                  aria-label={`Remove ${item.name} from menu`}
                                >
                                  <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                                  <span>Remove</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section 4: Deep Botanical Forest-Pine Craftsmanship & Visit Band */}
        <section
          id="craft"
          className="scroll-mt-20 bg-[#1a2b22] text-[#f4f2ec]"
        >
          <div className="max-w-[1280px] mx-auto px-5 sm:px-10 py-20 sm:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-7 flex flex-col justify-between gap-12">
              <div>
                <p className="text-xs font-medium tracking-[0.05em] text-[var(--color-wheat-soft)] mb-4">
                  Our Craft &amp; Kitchen
                </p>
                <h2 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] font-normal tracking-[-0.02em] text-[#f8f7f3] leading-[1.09] text-balance mb-6">
                  Silky cream cheese, <em className="italic font-normal">real couverture</em>, and small-batch patience.
                </h2>
                <p className="text-[15px] leading-[1.78] text-[#cfd6cf] max-w-[58ch] mb-4">
                  Every cheesecake is whipped, set chilled, or high-heat caramelized in small batches each morning using rich cream cheese, toasted kataifi pastry, Lotus Biscoff, roasted pistachio butter, and single-origin cocoa.
                </p>
                <p className="text-[15px] leading-[1.78] text-[#cfd6cf] max-w-[58ch]">
                  Order online anytime to reserve slices, whole 250g burnt basque cakes, signature brownie boxes, or warm Korean garlic buns for counter pickup or local delivery.
                </p>
              </div>

              <figure className="pt-8 border-t border-[#d6c096]/25">
                <blockquote className="font-display italic text-[21px] sm:text-[25px] font-normal text-[#f8f7f3] leading-[1.35] max-w-[34ch]">
                  “Great cheesecake needs zero gimmicks—just balanced sweetness, honest chocolate, and the patience to chill overnight.”
                </blockquote>
                <figcaption className="text-xs tracking-[0.02em] text-[#bfc8c0] mt-4">
                  The Cheesecake Studio · Handcrafted Daily
                </figcaption>
              </figure>
            </div>

            {/* Crisp alabaster Visit & Pickup panel floating on the dark pine canvas */}
            <div
              id="visit"
              className="scroll-mt-20 lg:col-span-5 bg-[var(--color-canvas)] text-[var(--color-ink)] rounded-[3px] p-7 sm:p-10 flex flex-col justify-between gap-7"
            >
              <div className="space-y-6">
                <div>
                  <p className="text-xs font-medium tracking-[0.04em] text-[var(--color-wheat)] mb-2">
                    Neighborhood Counter
                  </p>
                  <h3 className="font-display text-[26px] font-normal tracking-[-0.015em] text-[var(--color-ink)] mb-3">
                    Visit &amp; <em className="italic">Pickup</em>
                  </h3>
                  <div className="flex items-start justify-between gap-3 text-sm text-[var(--color-ink)]">
                    <p className="leading-relaxed">{BAKERY_INFO.address}</p>
                    <button
                      type="button"
                      onClick={handleCopyAddress}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent)] hover:opacity-75 shrink-0 cursor-pointer pt-0.5 transition-opacity"
                      aria-label="Copy bakery address"
                    >
                      {copiedAddress ? (
                        <>
                          <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="border-t border-[var(--color-line)] pt-5">
                  <p className="text-xs font-medium tracking-[0.03em] text-[var(--color-ink-muted)] mb-3">
                    Studio Hours
                  </p>
                  <dl className="space-y-2.5 text-sm tabular-nums">
                    {BAKERY_INFO.hours.map((entry) => (
                      <div key={entry.days} className="flex justify-between gap-4">
                        <dt className="text-[var(--color-ink-muted)]">{entry.days}</dt>
                        <dd className="font-medium text-[var(--color-ink)]">{entry.time}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="border-t border-[var(--color-line)] pt-5 text-sm space-y-1">
                  <p className="text-xs font-medium tracking-[0.03em] text-[var(--color-ink-muted)] mb-2">
                    Inquiries
                  </p>
                  <p className="text-[var(--color-ink)] tabular-nums">{BAKERY_INFO.phone}</p>
                  <p className="text-[var(--color-ink-muted)]">{BAKERY_INFO.email}</p>
                </div>
              </div>

              <div className="border-t border-[var(--color-line)] pt-6 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="px-5 py-3 text-[13px] font-medium tracking-[0.01em] text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open Order Bag ({totalCartCount})
                </button>
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(true)}
                  className="text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] border-b border-[var(--color-line-strong)] pb-0.5 cursor-pointer whitespace-nowrap tabular-nums"
                >
                  {isAdmin ? 'Studio Orders' : 'My Orders'}
                  {user && savedOrders.length > 0 ? ` (${savedOrders.length})` : ''}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
      )}

      {/* Calm editorial footer */}
      <footer className="bg-[var(--color-canvas)] border-t border-[var(--color-line)]">
        <div className="max-w-[1280px] w-full mx-auto px-5 sm:px-10 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--color-ink-muted)]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="font-display text-base font-medium text-[var(--color-ink)]">
              The Cheesecake Studio
            </span>
            <span aria-hidden="true">·</span>
            <span>© 2026 The Cheesecake Studio</span>
            <span aria-hidden="true">·</span>
            <span>{BAKERY_INFO.address}</span>
          </div>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleSelectTab('storefront', '#specials')}
              className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
            >
              Daily Specials
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('storefront', '#menu')}
              className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
            >
              Menu
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleSelectTab('inventory')}
                className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
              >
                Inventory
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
            >
              {isAdmin ? 'Studio Orders' : 'My Orders'}
            </button>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductModal
        item={activeProduct?.item ?? null}
        canOrder={activeProduct?.canOrder ?? true}
        remainingQty={activeProduct?.remainingQty}
        onClose={() => setActiveProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onPlaceOrder={handlePlaceOrder}
        onOpenHistory={() => setIsHistoryOpen(true)}
        historyCount={savedOrders.length}
      />

      <OrderHistoryModal
        isOpen={isHistoryOpen}
        orders={savedOrders}
        onClose={() => setIsHistoryOpen(false)}
        onUpdateStatus={handleUpdateOrderStatus}
        onDeleteOrder={handleDeleteOrder}
        onOpenStaffAccess={() => setIsStaffOpen(true)}
      />

      <AddMenuItemModal
        isOpen={isAddItemOpen}
        todayWeekday={todayWeekday}
        onClose={() => setIsAddItemOpen(false)}
        onSaveItem={handleSaveCustomItem}
      />

      <StaffAccessModal
        isOpen={isStaffOpen}
        onClose={() => setIsStaffOpen(false)}
        onNotify={showToast}
      />

      {/* Subtle toast confirmation */}
      {toast?.visible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-40 flex items-center gap-5 px-5 py-3.5 bg-[#1a2b22] text-[#f8f7f3] text-[13px] rounded-[3px] shadow-xl border border-[#d6c096]/25 animate-subtle-rise"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => {
              setToast(null);
              setIsCartOpen(true);
            }}
            className="text-xs font-medium tracking-[0.02em] border-b border-[#d6c096]/70 text-[#e8d9bb] hover:text-white hover:border-white whitespace-nowrap cursor-pointer pb-0.5 transition-colors"
          >
            View Bag
          </button>
        </div>
      )}
    </div>
  );
}
