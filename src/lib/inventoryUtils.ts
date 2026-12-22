import {
  BakeryItem,
  InventoryRecord,
  MenuCategory,
  SavedOrder,
  StockStatus,
} from '../types/bakery';

const CATEGORY_DEFAULT_PAR: Record<MenuCategory, number> = {
  'No Bake Cheesecake': 50,
  'Burnt Basque': 40,
  Brownies: 60,
  Tiramisu: 40,
  'Tres Leches': 40,
  'Cookie Tins': 30,
  'Arabian Kunafa': 30,
  'Add-Ons': 50,
};

export function getDefaultParStock(item: BakeryItem): number {
  if (typeof item.batchLimit === 'number' && item.batchLimit >= 1) {
    return Math.min(500, Math.max(30, Math.floor(item.batchLimit)));
  }
  return CATEGORY_DEFAULT_PAR[item.category] ?? 40;
}

export function getDefaultLowThreshold(parStock: number): number {
  return Math.max(5, Math.min(12, Math.ceil(parStock * 0.25)));
}

export function getStockStatus(stock: number, lowStockThreshold: number): StockStatus {
  if (stock <= 0) return 'out';
  if (stock <= lowStockThreshold) return 'low';
  return 'available';
}

/**
 * Computes the effective live stock for an item by subtracting any non-cancelled
 * orders placed after the item's last staff stock update/reset.
 */
export function resolveItemInventory(
  item: BakeryItem,
  syncedMap: Record<string, InventoryRecord>,
  orders: SavedOrder[]
): InventoryRecord {
  const synced = syncedMap[item.id];
  const baselineTime = synced?.updatedAt ? new Date(synced.updatedAt).getTime() : 0;

  let soldSinceBaseline = 0;
  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    const orderTime = new Date(order.createdAt).getTime();
    if (synced && baselineTime > 0 && !Number.isNaN(orderTime) && orderTime <= baselineTime) {
      continue;
    }
    for (const oi of order.items) {
      if (oi.itemId === item.id) {
        soldSinceBaseline += Math.max(0, Math.floor(oi.quantity));
      }
    }
  }

  if (synced) {
    return {
      ...synced,
      stock: Math.max(0, synced.stock - soldSinceBaseline),
    };
  }

  const initialStock = getDefaultParStock(item);
  const lowStockThreshold = getDefaultLowThreshold(initialStock);
  return {
    itemId: item.id,
    stock: Math.max(0, initialStock - soldSinceBaseline),
    initialStock,
    lowStockThreshold,
    updatedAt: '',
    isSynced: false,
  };
}

export function formatRelativeTime(iso: string): string {
  if (!iso) return 'Default stock';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
