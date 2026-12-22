import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BakeryItem,
  InventoryRecord,
  MenuCategory,
  OrderStatus,
  SavedOrder,
  StaffMember,
} from '../types/bakery';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getDefaultLowThreshold, getDefaultParStock } from './inventoryUtils';

const MENU_COLLECTION = 'menuItems';
const ORDERS_COLLECTION = 'orders';
const INVENTORY_COLLECTION = 'inventory';
const STAFF_COLLECTION = 'staffEmails';

export class OutOfStockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OutOfStockError';
  }
}

function formatTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || `item-${Date.now()}`;
}

export async function fetchCustomMenuItems(): Promise<BakeryItem[]> {
  try {
    const q = query(collection(db, MENU_COLLECTION), limit(100));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((snap) => {
      const data = snap.data();
      const price = typeof data.price === 'number' ? data.price : 0;
      const weight = typeof data.weight === 'string' ? data.weight : undefined;
      return {
        id: snap.id,
        name: String(data.name ?? ''),
        category: data.category as MenuCategory,
        price,
        weight,
        shortDescription: String(data.shortDescription ?? ''),
        description: String(data.description ?? ''),
        image: typeof data.image === 'string' ? data.image : undefined,
        imageAlt: String(data.name ?? ''),
        ingredients: Array.isArray(data.ingredients)
          ? data.ingredients.map(String).slice(0, 20)
          : [],
        allergens: Array.isArray(data.allergens)
          ? data.allergens.map(String).slice(0, 10)
          : [],
        dietary: Array.isArray(data.dietary)
          ? (data.dietary.filter((d) =>
              ['Vegetarian', 'Vegan', 'Dairy-Free'].includes(String(d))
            ) as ('Vegetarian' | 'Vegan' | 'Dairy-Free')[])
          : [],
        bakeTime: String(data.bakeTime ?? 'Fresh Daily'),
        isDailySpecial: Boolean(data.isDailySpecial),
        batchLimit: typeof data.batchLimit === 'number' ? data.batchLimit : undefined,
        isCustom: true,
        variants: [
          {
            id: 'standard',
            label: weight || 'Standard',
            priceDelta: 0,
          },
        ],
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, MENU_COLLECTION);
  }
}

export async function createCustomMenuItem(
  item: BakeryItem,
  uid: string
): Promise<BakeryItem> {
  const safeId = sanitizeId(item.id);
  const path = `${MENU_COLLECTION}/${safeId}`;

  const payload: Record<string, unknown> = {
    name: item.name.trim().slice(0, 100),
    category: item.category,
    price: Number(item.price),
    shortDescription: item.shortDescription.trim().slice(0, 220),
    description: (item.description || item.shortDescription).trim().slice(0, 800),
    ingredients: item.ingredients.map((s) => s.trim()).filter(Boolean).slice(0, 20),
    allergens: item.allergens.map((s) => s.trim()).filter(Boolean).slice(0, 10),
    dietary: (item.dietary ?? []).slice(0, 5),
    bakeTime: item.bakeTime.trim().slice(0, 40) || 'Fresh Daily',
    isDailySpecial: Boolean(item.isDailySpecial),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (item.weight && item.weight.trim()) {
    payload.weight = item.weight.trim().slice(0, 60);
  }
  if (
    item.image &&
    /^https:\/\/.+$/.test(item.image.trim()) &&
    item.image.trim().length <= 500
  ) {
    payload.image = item.image.trim();
  }
  if (
    typeof item.batchLimit === 'number' &&
    item.batchLimit >= 1 &&
    item.batchLimit <= 500
  ) {
    payload.batchLimit = Math.floor(item.batchLimit);
  }

  try {
    await setDoc(doc(db, MENU_COLLECTION, safeId), payload);
    const parStock = getDefaultParStock(item);
    await setDoc(doc(db, INVENTORY_COLLECTION, safeId), {
      stock: parStock,
      initialStock: parStock,
      lowStockThreshold: getDefaultLowThreshold(parStock),
      updatedAt: serverTimestamp(),
    });
    return {
      ...item,
      id: safeId,
      isCustom: true,
      image: payload.image as string | undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeCustomMenuItem(itemId: string): Promise<void> {
  const path = `${MENU_COLLECTION}/${itemId}`;
  try {
    await deleteDoc(doc(db, MENU_COLLECTION, itemId));
    await deleteDoc(doc(db, INVENTORY_COLLECTION, itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToInventory(
  onInventory: (records: Record<string, InventoryRecord>) => void,
  onError?: () => void
): () => void {
  const q = query(collection(db, INVENTORY_COLLECTION), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, InventoryRecord> = {};
      for (const snap of snapshot.docs) {
        const d = snap.data();
        const stock = typeof d.stock === 'number' ? Math.max(0, Math.floor(d.stock)) : 0;
        const initialStock =
          typeof d.initialStock === 'number'
            ? Math.max(1, Math.floor(d.initialStock))
            : Math.max(1, stock);
        const lowStockThreshold =
          typeof d.lowStockThreshold === 'number'
            ? Math.max(0, Math.floor(d.lowStockThreshold))
            : getDefaultLowThreshold(initialStock);
        map[snap.id] = {
          itemId: snap.id,
          stock,
          initialStock,
          lowStockThreshold,
          lastOrderId: typeof d.lastOrderId === 'string' ? d.lastOrderId : undefined,
          updatedAt: d.updatedAt ? formatTimestamp(d.updatedAt) : '',
          isSynced: true,
        };
      }
      onInventory(map);
    },
    (error) => {
      if (onError) {
        onError();
        return;
      }
      handleFirestoreError(error, OperationType.LIST, INVENTORY_COLLECTION);
    }
  );
}

export async function upsertInventoryItem(
  itemId: string,
  stock: number,
  initialStock: number,
  lowStockThreshold: number
): Promise<void> {
  const safeId = sanitizeId(itemId);
  const path = `${INVENTORY_COLLECTION}/${safeId}`;
  const clampedInitial = Math.min(10000, Math.max(1, Math.floor(initialStock)));
  const clampedStock = Math.min(10000, Math.max(0, Math.floor(stock)));
  const clampedThreshold = Math.min(500, Math.max(0, Math.floor(lowStockThreshold)));

  try {
    await setDoc(doc(db, INVENTORY_COLLECTION, safeId), {
      stock: clampedStock,
      initialStock: clampedInitial,
      lowStockThreshold: clampedThreshold,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function initializeInventoryDefaults(
  items: BakeryItem[],
  existingMap: Record<string, InventoryRecord>
): Promise<number> {
  const missing = items.filter((item) => !existingMap[item.id]);
  if (missing.length === 0) return 0;

  try {
    // Firestore batch supports up to 500 writes
    for (let i = 0; i < missing.length; i += 400) {
      const chunk = missing.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const safeId = sanitizeId(item.id);
        const par = getDefaultParStock(item);
        batch.set(doc(db, INVENTORY_COLLECTION, safeId), {
          stock: par,
          initialStock: par,
          lowStockThreshold: getDefaultLowThreshold(par),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return missing.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, INVENTORY_COLLECTION);
  }
}

export async function restockAllLowAndOut(
  items: BakeryItem[],
  existingMap: Record<string, InventoryRecord>
): Promise<number> {
  const targets = items.filter((item) => {
    const rec = existingMap[item.id];
    if (!rec) return true;
    return rec.stock <= rec.lowStockThreshold;
  });
  if (targets.length === 0) return 0;

  try {
    for (let i = 0; i < targets.length; i += 400) {
      const chunk = targets.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const safeId = sanitizeId(item.id);
        const existing = existingMap[item.id];
        const par = existing ? existing.initialStock : getDefaultParStock(item);
        const threshold = existing
          ? existing.lowStockThreshold
          : getDefaultLowThreshold(par);
        batch.set(doc(db, INVENTORY_COLLECTION, safeId), {
          stock: par,
          initialStock: par,
          lowStockThreshold: threshold,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return targets.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, INVENTORY_COLLECTION);
  }
}

export async function applyHigherDefaultInventory(
  items: BakeryItem[],
  existingMap: Record<string, InventoryRecord>
): Promise<number> {
  if (items.length === 0) return 0;

  try {
    for (let i = 0; i < items.length; i += 400) {
      const chunk = items.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const safeId = sanitizeId(item.id);
        const defaultPar = getDefaultParStock(item);
        const existing = existingMap[item.id];
        const nextPar = existing ? Math.max(existing.initialStock, defaultPar) : defaultPar;
        const nextThreshold = getDefaultLowThreshold(nextPar);
        batch.set(doc(db, INVENTORY_COLLECTION, safeId), {
          stock: nextPar,
          initialStock: nextPar,
          lowStockThreshold: nextThreshold,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return items.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, INVENTORY_COLLECTION);
  }
}

export async function createOrderInFirestore(
  order: SavedOrder,
  uid: string
): Promise<SavedOrder> {
  const orderId = sanitizeId(
    `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  );
  const path = `${ORDERS_COLLECTION}/${orderId}`;

  const compactItems = order.items.slice(0, 30).map((ci) => ({
    cartKey: ci.cartKey.slice(0, 140),
    itemId: ci.itemId.slice(0, 128),
    name: ci.name.slice(0, 100),
    category: ci.category,
    variantId: ci.variantId.slice(0, 60),
    variantLabel: ci.variantLabel.slice(0, 60),
    unitPrice: Number(ci.unitPrice),
    quantity: Math.max(1, Math.floor(ci.quantity)),
  }));

  const payload: Record<string, unknown> = {
    orderNumber: order.orderNumber,
    userId: uid,
    status: 'pending' as OrderStatus,
    fulfillment: order.fulfillment,
    timeSlot: order.timeSlot.slice(0, 80),
    customerName: order.customerName.trim().slice(0, 100),
    customerEmail: order.customerEmail.trim().slice(0, 150),
    customerPhone: order.customerPhone.trim().slice(0, 25),
    paymentMethod: order.paymentMethod,
    items: compactItems,
    subtotal: Number(order.subtotal),
    deliveryFee: Number(order.deliveryFee),
    tax: Number(order.tax),
    total: Number(order.total),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (order.fulfillment === 'delivery' && order.deliveryAddress?.trim()) {
    payload.deliveryAddress = order.deliveryAddress.trim().slice(0, 240);
  }
  if (order.notes?.trim()) {
    payload.notes = order.notes.trim().slice(0, 300);
  }

  try {
    await setDoc(doc(db, ORDERS_COLLECTION, orderId), payload);
    return {
      ...order,
      id: orderId,
      userId: uid,
      status: 'pending',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToOrders(
  uid: string,
  isAdmin: boolean,
  onOrders: (orders: SavedOrder[]) => void
): () => void {
  const colRef = collection(db, ORDERS_COLLECTION);
  const q = isAdmin
    ? query(colRef, limit(200))
    : query(colRef, where('userId', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SavedOrder[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        return {
          id: snap.id,
          orderNumber: String(d.orderNumber ?? ''),
          userId: String(d.userId ?? ''),
          status: (d.status as OrderStatus) ?? 'pending',
          createdAt: formatTimestamp(d.createdAt),
          fulfillment: d.fulfillment === 'delivery' ? 'delivery' : 'pickup',
          timeSlot: String(d.timeSlot ?? ''),
          customerName: String(d.customerName ?? ''),
          customerEmail: String(d.customerEmail ?? ''),
          customerPhone: String(d.customerPhone ?? ''),
          deliveryAddress:
            typeof d.deliveryAddress === 'string' ? d.deliveryAddress : undefined,
          notes: typeof d.notes === 'string' ? d.notes : undefined,
          paymentMethod:
            d.paymentMethod === 'card_on_pickup'
              ? 'card_on_pickup'
              : 'pay_at_counter',
          items: Array.isArray(d.items) ? (d.items as SavedOrder['items']) : [],
          subtotal: typeof d.subtotal === 'number' ? d.subtotal : 0,
          deliveryFee: typeof d.deliveryFee === 'number' ? d.deliveryFee : 0,
          tax: typeof d.tax === 'number' ? d.tax : 0,
          total: typeof d.total === 'number' ? d.total : 0,
        };
      });

      list.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      onOrders(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
    }
  );
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const path = `${ORDERS_COLLECTION}/${orderId}`;
  try {
    await runTransaction(db, async (transaction) => {
      const orderRef = doc(db, ORDERS_COLLECTION, orderId);
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Order not found.');
      }
      transaction.update(orderRef, {
        status,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderById(orderId: string): Promise<void> {
  const path = `${ORDERS_COLLECTION}/${orderId}`;
  try {
    await deleteDoc(doc(db, ORDERS_COLLECTION, orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToStaffMembers(
  onStaff: (members: StaffMember[]) => void
): () => void {
  const q = query(collection(db, STAFF_COLLECTION), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: StaffMember[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        return {
          email: String(d.email ?? snap.id),
          name: String(d.name ?? ''),
          addedBy: String(d.addedBy ?? ''),
          createdAt: d.createdAt ? formatTimestamp(d.createdAt) : '',
        };
      });
      list.sort((a, b) => a.name.localeCompare(b.name));
      onStaff(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, STAFF_COLLECTION);
    }
  );
}

export async function addStaffMember(
  email: string,
  name: string,
  ownerUid: string
): Promise<StaffMember> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = name.trim().slice(0, 80);
  const path = `${STAFF_COLLECTION}/${normalizedEmail}`;
  try {
    await setDoc(doc(db, STAFF_COLLECTION, normalizedEmail), {
      email: normalizedEmail,
      name: cleanName,
      addedBy: ownerUid,
      createdAt: serverTimestamp(),
    });
    return {
      email: normalizedEmail,
      name: cleanName,
      addedBy: ownerUid,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeStaffMember(email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const path = `${STAFF_COLLECTION}/${normalizedEmail}`;
  try {
    await deleteDoc(doc(db, STAFF_COLLECTION, normalizedEmail));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
