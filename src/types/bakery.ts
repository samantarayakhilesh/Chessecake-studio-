export type Weekday =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type MenuCategory =
  | 'No Bake Cheesecake'
  | 'Burnt Basque'
  | 'Brownies'
  | 'Tiramisu'
  | 'Tres Leches'
  | 'Cookie Tins'
  | 'Arabian Kunafa'
  | 'Add-Ons';

export interface ProductVariant {
  id: string;
  label: string;
  priceDelta: number;
}

export interface BakeryItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  weight?: string;
  shortDescription: string;
  description: string;
  image?: string;
  imageAlt?: string;
  ingredients: string[];
  allergens: string[];
  dietary?: ('Vegan' | 'Vegetarian' | 'Dairy-Free')[];
  bakeTime: string;
  isDailySpecial?: boolean;
  dailySpecialDay?: Weekday;
  batchLimit?: number;
  isCustom?: boolean;
  variants: ProductVariant[];
}

export interface CartItem {
  cartKey: string;
  itemId: string;
  name: string;
  category: MenuCategory;
  variantId: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  image?: string;
  batchLimit?: number;
}

export type FulfillmentMethod = 'pickup' | 'delivery';

export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface SavedOrder {
  id?: string;
  orderNumber: string;
  userId?: string;
  status: OrderStatus;
  createdAt: string;
  fulfillment: FulfillmentMethod;
  timeSlot: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress?: string;
  notes?: string;
  paymentMethod: 'pay_at_counter' | 'card_on_pickup';
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
}

export type StockStatus = 'available' | 'low' | 'out';

export interface InventoryRecord {
  itemId: string;
  stock: number;
  initialStock: number;
  lowStockThreshold: number;
  lastOrderId?: string;
  updatedAt: string;
  isSynced: boolean;
}

export interface StaffMember {
  email: string;
  name: string;
  addedBy: string;
  createdAt: string;
}
