import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, LogIn, Minus, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BAKERY_INFO, PICKUP_SLOTS } from '../data/bakeryData';
import { CartItem, FulfillmentMethod, SavedOrder } from '../types/bakery';
import { formatINR } from '../utils/currency';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (cartKey: string, nextQty: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onPlaceOrder: (order: SavedOrder) => Promise<SavedOrder>;
  onOpenHistory: () => void;
  historyCount: number;
}

type DrawerStep = 'bag' | 'checkout' | 'confirmation';

export function CartDrawer({
  isOpen,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onPlaceOrder,
  onOpenHistory,
  historyCount,
}: CartDrawerProps) {
  const { user, signInWithGoogle, authError } = useAuth();
  const [step, setStep] = useState<DrawerStep>('bag');
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>('pickup');
  const [timeSlot, setTimeSlot] = useState<string>(PICKUP_SLOTS[0].label);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'pay_at_counter' | 'card_on_pickup'>(
    'pay_at_counter'
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<SavedOrder | null>(null);

  useEffect(() => {
    if (user) {
      if (!customerName && user.displayName) setCustomerName(user.displayName);
      if (!customerEmail && user.email) setCustomerEmail(user.email);
    }
  }, [user, customerName, customerEmail]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && step === 'confirmation' && items.length > 0) {
      setStep('bag');
      setConfirmedOrder(null);
    }
    if (!isOpen && step === 'confirmation') {
      const timer = window.setTimeout(() => {
        setStep('bag');
        setConfirmedOrder(null);
      }, 220);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, items.length, step]);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const qualifiesFreeDelivery = subtotal >= BAKERY_INFO.freeDeliveryThreshold;
  const deliveryFee =
    fulfillment === 'delivery' && items.length > 0 && !qualifiesFreeDelivery
      ? BAKERY_INFO.deliveryFee
      : 0;
  const tax = subtotal * BAKERY_INFO.taxRate;
  const total = subtotal + deliveryFee + tax;
  const remainingForFreeDelivery = Math.max(
    0,
    BAKERY_INFO.freeDeliveryThreshold - subtotal
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      setErrorMsg('Please sign in with Google to place and track your order.');
      return;
    }
    if (!customerName.trim()) {
      setErrorMsg('Please enter your name for the order.');
      return;
    }
    if (!customerEmail.trim() || !/^.+@.+\..+$/.test(customerEmail.trim())) {
      setErrorMsg('Please enter a valid email address for your receipt.');
      return;
    }
    if (!customerPhone.trim() || customerPhone.replace(/\D/g, '').length < 7) {
      setErrorMsg('Please enter a valid phone number.');
      return;
    }
    if (fulfillment === 'delivery' && deliveryAddress.trim().length < 5) {
      setErrorMsg('Please enter your local delivery street address.');
      return;
    }

    const orderNum = `TCS-${1040 + Math.floor(Math.random() * 8900)}`;
    const newOrder: SavedOrder = {
      orderNumber: orderNum,
      status: 'pending',
      createdAt: new Date().toISOString(),
      fulfillment,
      timeSlot,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      deliveryAddress: fulfillment === 'delivery' ? deliveryAddress.trim() : undefined,
      notes: notes.trim() || undefined,
      paymentMethod,
      items: [...items],
      subtotal,
      deliveryFee,
      tax,
      total,
    };

    try {
      setSubmitting(true);
      const saved = await onPlaceOrder(newOrder);
      setConfirmedOrder(saved);
      setStep('confirmation');
      setNotes('');
    } catch {
      setErrorMsg('Could not save your order. Please verify your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1c1f1c]/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Order bag and checkout"
    >
      <aside
        className="w-full max-w-md bg-[var(--color-canvas)] h-full shadow-2xl border-l border-[var(--color-line)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer header */}
        <div className="flex items-center justify-between px-6 h-16 border-b border-[var(--color-line)] shrink-0">
          <div className="flex items-center gap-2">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('bag')}
                className="inline-flex items-center justify-center w-8 h-8 -ml-2 rounded-[3px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer"
                aria-label="Back to bag"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
            <h2 className="font-display text-2xl font-normal tracking-[-0.015em] text-[var(--color-ink)]">
              {step === 'bag'
                ? 'Your Order Bag'
                : step === 'checkout'
                  ? 'Order Details'
                  : 'Order Confirmed'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-[3px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer"
            aria-label="Close order bag"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Drawer body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <p className="font-display text-xl text-[var(--color-ink)] mb-2">
                    Your bag is currently empty
                  </p>
                  <p className="text-sm text-[var(--color-ink-muted)] max-w-[260px] mb-6 leading-relaxed">
                    Browse today’s cheesecakes, brownies, and kunafa specials to place a pickup or delivery order.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 text-sm font-medium text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors cursor-pointer"
                  >
                    Browse the Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenHistory();
                    }}
                    className="mt-4 text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] underline underline-offset-4 cursor-pointer"
                  >
                    {historyCount > 0
                      ? `View Orders (${historyCount})`
                      : 'Sign In / View Orders'}
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <span className="block text-xs font-medium text-[var(--color-ink-muted)] mb-2">
                      Fulfillment
                    </span>
                    <div className="grid grid-cols-2 p-1 bg-[var(--color-surface)] rounded-[3px]">
                      <button
                        type="button"
                        onClick={() => setFulfillment('pickup')}
                        className={`py-2 text-sm font-medium rounded-[3px] transition-colors cursor-pointer ${
                          fulfillment === 'pickup'
                            ? 'bg-white text-[var(--color-ink)] shadow-xs'
                            : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        Counter Pickup
                      </button>
                      <button
                        type="button"
                        onClick={() => setFulfillment('delivery')}
                        className={`py-2 text-sm font-medium rounded-[3px] transition-colors cursor-pointer ${
                          fulfillment === 'delivery'
                            ? 'bg-white text-[var(--color-ink)] shadow-xs'
                            : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        Local Delivery
                      </button>
                    </div>
                    {fulfillment === 'delivery' && (
                      <p className="mt-2 text-xs text-[var(--color-ink-muted)] tabular-nums">
                        {qualifiesFreeDelivery
                          ? 'Free local delivery applied.'
                          : `Add ${formatINR(remainingForFreeDelivery)} more for free local delivery.`}
                      </p>
                    )}
                  </div>

                  <ul className="divide-y divide-[var(--color-line)] border-t border-b border-[var(--color-line)]">
                    {items.map((item) => (
                      <li key={item.cartKey} className="py-4 flex gap-3.5">
                        {item.image && (
                          <div className="w-16 h-16 shrink-0 rounded-[3px] overflow-hidden bg-[var(--color-surface)]">
                            <SafeImage
                              src={item.image}
                              alt={item.name}
                              fallbackLabel={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-semibold text-[var(--color-ink)] leading-snug">
                                {item.name}
                              </h3>
                              <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">
                                {item.variantLabel}
                              </p>
                            </div>
                            <span className="text-sm font-medium text-[var(--color-ink)] tabular-nums shrink-0">
                              {formatINR(item.unitPrice * item.quantity)}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex items-center border border-[var(--color-line)] bg-white rounded-[3px]">
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.cartKey, item.quantity - 1)}
                                className="w-8 h-8 inline-flex items-center justify-center text-[var(--color-ink)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer"
                                aria-label={`Decrease quantity of ${item.name}`}
                              >
                                <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                              <span className="w-8 text-center text-xs font-medium tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={
                                  typeof item.batchLimit === 'number' &&
                                  item.quantity >= item.batchLimit
                                }
                                onClick={() => onUpdateQuantity(item.cartKey, item.quantity + 1)}
                                className="w-8 h-8 inline-flex items-center justify-center text-[var(--color-ink)] hover:bg-[var(--color-surface)] disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
                                aria-label={`Increase quantity of ${item.name}`}
                              >
                                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.cartKey)}
                              className="inline-flex items-center gap-1 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] transition-colors cursor-pointer"
                              aria-label={`Remove ${item.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div>
                    <label
                      htmlFor="pickup-slot"
                      className="block text-xs font-medium text-[var(--color-ink-muted)] mb-2"
                    >
                      {fulfillment === 'pickup' ? 'Pickup Window' : 'Delivery Window'}
                    </label>
                    <select
                      id="pickup-slot"
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)]"
                    >
                      {PICKUP_SLOTS.map((slot) => (
                        <option key={slot.id} value={slot.label}>
                          {slot.label} · {slot.tag}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="bakery-checkout-form" onSubmit={handleSubmit} className="space-y-4">
              {!user && (
                <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-[3px] p-4 space-y-3">
                  <p className="text-xs leading-relaxed text-[var(--color-ink)]">
                    Sign in with Google so your order is securely saved to your account and sent live to the studio kitchen.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="w-full inline-flex items-center justify-center gap-2 h-10 text-xs font-medium text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Continue with Google</span>
                  </button>
                  {authError && (
                    <p className="text-xs text-[var(--color-danger)]">{authError}</p>
                  )}
                </div>
              )}

              <div className="bg-[var(--color-surface)] rounded-[3px] px-4 py-3 text-xs text-[var(--color-ink-muted)] flex items-center justify-between gap-3">
                <span>
                  {fulfillment === 'pickup' ? 'Counter Pickup' : 'Local Delivery'} · {timeSlot}
                </span>
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="text-[var(--color-ink)] underline underline-offset-2 shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>

              <div>
                <label
                  htmlFor="customer-name"
                  className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="customer-name"
                  type="text"
                  required
                  maxLength={100}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Riya Sharma"
                  className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="customer-email"
                    className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
                  >
                    Email
                  </label>
                  <input
                    id="customer-email"
                    type="email"
                    required
                    maxLength={150}
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="riya@example.com"
                    className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
                  />
                </div>
                <div>
                  <label
                    htmlFor="customer-phone"
                    className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
                  >
                    Phone
                  </label>
                  <input
                    id="customer-phone"
                    type="tel"
                    required
                    maxLength={25}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
                  />
                </div>
              </div>

              {fulfillment === 'delivery' && (
                <div>
                  <label
                    htmlFor="delivery-address"
                    className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
                  >
                    Delivery Street Address
                  </label>
                  <input
                    id="delivery-address"
                    type="text"
                    required
                    maxLength={240}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House / Flat, Street, Landmark"
                    className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
                  />
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-[var(--color-ink)] mb-2">
                  Payment
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('pay_at_counter')}
                    className={`px-3 py-2.5 text-left rounded-[3px] border text-xs transition-colors cursor-pointer ${
                      paymentMethod === 'pay_at_counter'
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/6 text-[var(--color-ink)] font-medium'
                        : 'border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]'
                    }`}
                  >
                    {fulfillment === 'pickup' ? 'Pay at Counter' : 'Pay on Delivery'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card_on_pickup')}
                    className={`px-3 py-2.5 text-left rounded-[3px] border text-xs transition-colors cursor-pointer ${
                      paymentMethod === 'card_on_pickup'
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/6 text-[var(--color-ink)] font-medium'
                        : 'border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]'
                    }`}
                  >
                    UPI / Card on Pickup
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="order-notes"
                  className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
                >
                  Order or Gift Notes (Optional)
                </label>
                <textarea
                  id="order-notes"
                  rows={2}
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Write happy birthday on the box, extra spoon..."
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60 resize-none"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-[var(--color-danger)] bg-[#9f2a23]/8 px-3 py-2 rounded-[3px]">
                  {errorMsg}
                </p>
              )}
            </form>
          )}

          {step === 'confirmation' && confirmedOrder && (
            <div className="py-4 space-y-6">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="w-6 h-6 text-[var(--color-accent)] shrink-0 mt-0.5"
                  strokeWidth={1.75}
                />
                <div>
                  <p className="font-mono text-xs text-[var(--color-ink-muted)] mb-1">
                    Order {confirmedOrder.orderNumber} · Status: Pending
                  </p>
                  <h3 className="font-display text-2xl font-normal text-[var(--color-ink)] leading-tight">
                    Your order is live in our kitchen, {confirmedOrder.customerName.split(' ')[0]}.
                  </h3>
                  <p className="text-sm text-[var(--color-ink-muted)] mt-2 leading-relaxed">
                    Track live updates anytime under <strong>My Orders</strong>.
                  </p>
                </div>
              </div>

              <div className="bg-[var(--color-surface)] rounded-[3px] p-4 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--color-ink-muted)]">Fulfillment</span>
                  <span className="font-medium text-[var(--color-ink)]">
                    {confirmedOrder.fulfillment === 'pickup'
                      ? 'Counter Pickup'
                      : 'Local Delivery'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--color-ink-muted)]">Window</span>
                  <span className="font-medium text-[var(--color-ink)] tabular-nums">
                    {confirmedOrder.timeSlot}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--color-ink-muted)]">Location</span>
                  <span className="font-medium text-[var(--color-ink)] text-right">
                    {confirmedOrder.fulfillment === 'pickup'
                      ? BAKERY_INFO.address
                      : confirmedOrder.deliveryAddress}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-medium text-[var(--color-ink-muted)] mb-2">
                  Items Ordered
                </h4>
                <ul className="divide-y divide-[var(--color-line)] border-t border-b border-[var(--color-line)] text-sm">
                  {confirmedOrder.items.map((item) => (
                    <li key={item.cartKey} className="py-2.5 flex justify-between gap-3">
                      <span className="text-[var(--color-ink)]">
                        <span className="tabular-nums font-medium mr-1.5">
                          {item.quantity}×
                        </span>
                        {item.name}
                        <span className="text-[var(--color-ink-muted)] text-xs ml-1.5">
                          ({item.variantLabel})
                        </span>
                      </span>
                      <span className="tabular-nums text-[var(--color-ink)] shrink-0">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex justify-between text-base font-semibold text-[var(--color-ink)] pt-3 tabular-nums">
                  <span>Total Due</span>
                  <span>{formatINR(confirmedOrder.total)}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Drawer footer */}
        <div className="border-t border-[var(--color-line)] px-6 py-5 bg-[var(--color-canvas)] shrink-0">
          {step === 'bag' && items.length > 0 && (
            <div className="space-y-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[var(--color-ink-muted)]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatINR(subtotal)}</span>
                </div>
                {fulfillment === 'delivery' && (
                  <div className="flex justify-between text-[var(--color-ink-muted)]">
                    <span>Local Delivery</span>
                    <span className="tabular-nums">
                      {deliveryFee === 0 ? 'Free' : formatINR(deliveryFee)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-base font-semibold text-[var(--color-ink)] pt-2 border-t border-[var(--color-line)]">
                  <span>Estimated Total</span>
                  <span className="tabular-nums">{formatINR(total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full h-12 text-sm font-medium text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors cursor-pointer"
              >
                Continue to Order Details
              </button>
            </div>
          )}

          {step === 'checkout' && (
            <div className="space-y-3">
              <div className="flex justify-between text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                <span>Total Due ({fulfillment === 'pickup' ? 'Pickup' : 'Delivery'})</span>
                <span>{formatINR(total)}</span>
              </div>
              <button
                type="submit"
                disabled={submitting || !user}
                form="bakery-checkout-form"
                className="w-full h-12 text-sm font-medium text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:opacity-45 rounded-[3px] transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
              >
                {submitting
                  ? 'Placing Order...'
                  : !user
                    ? 'Sign in above to Place Order'
                    : `Place Order · ${formatINR(total)}`}
              </button>
            </div>
          )}

          {step === 'confirmation' && (
            <button
              type="button"
              onClick={onClose}
              className="w-full h-12 text-sm font-medium text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors cursor-pointer"
            >
              Done
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
