import { useEffect } from 'react';
import { X } from 'lucide-react';
import { SavedOrder } from '../types/bakery';
import { formatINR } from '../utils/currency';

interface OrderHistoryModalProps {
  isOpen: boolean;
  orders: SavedOrder[];
  onClose: () => void;
}

export function OrderHistoryModal({ isOpen, orders, onClose }: OrderHistoryModalProps) {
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

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1c1f1c]/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-history-title"
    >
      <div
        className="w-full max-w-lg bg-[var(--color-canvas)] border border-[var(--color-line)] rounded-[3px] overflow-hidden shadow-2xl max-h-[85vh] flex flex-col animate-subtle-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 h-16 border-b border-[var(--color-line)] shrink-0">
          <h2
            id="order-history-title"
            className="font-display text-2xl font-normal tracking-[-0.015em] text-[var(--color-ink)]"
          >
            Your Recent Orders
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-[3px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer"
            aria-label="Close order history"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {orders.length === 0 ? (
            <p className="text-sm text-[var(--color-ink-muted)] text-center py-8">
              No orders placed in this browser yet.
            </p>
          ) : (
            orders.map((order) => (
              <div
                key={order.orderNumber}
                className="border border-[var(--color-line)] bg-white rounded-[3px] p-4 space-y-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs text-[var(--color-accent)] font-medium">
                      {order.orderNumber}
                    </span>
                    <span className="text-xs text-[var(--color-ink-muted)] ml-2">
                      · {order.fulfillment === 'pickup' ? 'Pickup' : 'Delivery'}
                    </span>
                  </div>
                  <span className="text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                    {formatINR(order.total)}
                  </span>
                </div>

                <p className="text-xs text-[var(--color-ink-muted)] tabular-nums">
                  {order.timeSlot} · {order.customerName}
                </p>

                <ul className="border-t border-[var(--color-line)] pt-2.5 space-y-1 text-xs text-[var(--color-ink)]">
                  {order.items.map((item) => (
                    <li key={item.cartKey} className="flex justify-between gap-2">
                      <span>
                        <span className="tabular-nums font-medium mr-1">
                          {item.quantity}×
                        </span>
                        {item.name} ({item.variantLabel})
                      </span>
                      <span className="tabular-nums text-[var(--color-ink-muted)]">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
