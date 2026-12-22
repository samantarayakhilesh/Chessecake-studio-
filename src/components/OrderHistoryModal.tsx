import { useEffect, useState } from 'react';
import { LogIn, LogOut, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { OrderStatus, SavedOrder } from '../types/bakery';
import { formatINR } from '../utils/currency';

interface OrderHistoryModalProps {
  isOpen: boolean;
  orders: SavedOrder[];
  onClose: () => void;
  onUpdateStatus: (orderId: string, status: OrderStatus, order?: SavedOrder) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onOpenStaffAccess?: () => void;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  preparing: 'Preparing',
  ready: 'Ready for Pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const ALL_STATUSES: OrderStatus[] = [
  'pending',
  'preparing',
  'ready',
  'completed',
  'cancelled',
];

export function OrderHistoryModal({
  isOpen,
  orders,
  onClose,
  onUpdateStatus,
  onDeleteOrder,
  onOpenStaffAccess,
}: OrderHistoryModalProps) {
  const { user, isAdmin, isOwner, signInWithGoogle, signOutUser, authError } = useAuth();
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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

  async function handleStatusChange(
    orderId: string,
    status: OrderStatus,
    order?: SavedOrder
  ) {
    setActionError(null);
    setBusyOrderId(orderId);
    try {
      await onUpdateStatus(orderId, status, order);
    } catch {
      setActionError('Unable to update order status right now.');
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleDelete(orderId: string) {
    setActionError(null);
    setBusyOrderId(orderId);
    try {
      await onDeleteOrder(orderId);
    } catch {
      setActionError('Unable to delete order.');
    } finally {
      setBusyOrderId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1c1f1c]/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-history-title"
    >
      <div
        className="w-full max-w-2xl bg-[var(--color-canvas)] border border-[var(--color-line)] rounded-[3px] overflow-hidden shadow-2xl max-h-[88vh] flex flex-col animate-subtle-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 h-16 border-b border-[var(--color-line)] shrink-0">
          <div>
            <h2
              id="order-history-title"
              className="font-display text-2xl font-normal tracking-[-0.015em] text-[var(--color-ink)]"
            >
              {isAdmin ? 'Studio Orders Dashboard' : 'My Orders'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-[3px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer"
            aria-label="Close orders panel"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Account bar */}
        <div className="px-6 py-3 bg-[var(--color-surface)] border-b border-[var(--color-line)] flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          {user ? (
            <>
              <span className="text-[var(--color-ink-muted)] truncate">
                Signed in as{' '}
                <strong className="text-[var(--color-ink)] font-medium">
                  {user.email}
                </strong>
                {isOwner ? ' · Studio Owner' : isAdmin ? ' · Staff' : ''}
              </span>
              <div className="flex items-center gap-4 shrink-0">
                {isOwner && onOpenStaffAccess && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenStaffAccess();
                    }}
                    className="text-[var(--color-accent)] font-medium hover:underline cursor-pointer"
                  >
                    Manage Staff
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          ) : (
            <span className="text-[var(--color-ink-muted)]">
              Sign in with Google to view your live orders across devices.
            </span>
          )}
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {!user ? (
            <div className="py-12 text-center space-y-4">
              <p className="text-sm text-[var(--color-ink-muted)] max-w-sm mx-auto leading-relaxed">
                Customers can track live order status, and the studio owner can manage all incoming orders here.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Sign in with Google</span>
              </button>
              {authError && (
                <p className="text-xs text-[var(--color-danger)]">{authError}</p>
              )}
            </div>
          ) : orders.length === 0 ? (
            <p className="text-sm text-[var(--color-ink-muted)] text-center py-10">
              {isAdmin
                ? 'No customer orders received yet.'
                : 'You have not placed any orders yet.'}
            </p>
          ) : (
            <>
              {actionError && (
                <p className="text-xs text-[var(--color-danger)] bg-[#9f2a23]/8 px-3 py-2 rounded-[3px]">
                  {actionError}
                </p>
              )}
              {orders.map((order) => {
                const isBusy = busyOrderId === order.id;
                return (
                  <div
                    key={order.id ?? order.orderNumber}
                    className="border border-[var(--color-line)] bg-white rounded-[3px] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-mono text-xs text-[var(--color-accent)] font-medium">
                          {order.orderNumber}
                        </span>
                        <span className="text-xs text-[var(--color-ink-muted)]">
                          · {order.fulfillment === 'pickup' ? 'Pickup' : 'Delivery'} · Status:{' '}
                          <strong className="text-[var(--color-ink)] font-medium">
                            {STATUS_LABELS[order.status]}
                          </strong>
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                        {formatINR(order.total)}
                      </span>
                    </div>

                    <div className="text-xs text-[var(--color-ink-muted)] space-y-0.5 tabular-nums">
                      <p>
                        {order.timeSlot} · {order.customerName} ({order.customerPhone})
                      </p>
                      {order.fulfillment === 'delivery' && order.deliveryAddress && (
                        <p>Deliver to: {order.deliveryAddress}</p>
                      )}
                      {order.notes && <p>Notes: {order.notes}</p>}
                    </div>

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

                    {order.id && (
                      <div className="border-t border-[var(--color-line)] pt-3 flex flex-wrap items-center justify-between gap-3">
                        {isAdmin ? (
                          <>
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor={`status-${order.id}`}
                                className="text-xs text-[var(--color-ink-muted)]"
                              >
                                Update Status:
                              </label>
                              <select
                                id={`status-${order.id}`}
                                value={order.status}
                                disabled={isBusy}
                                onChange={(e) =>
                                  void handleStatusChange(
                                    order.id!,
                                    e.target.value as OrderStatus,
                                    order
                                  )
                                }
                                className="h-8 px-2 text-xs bg-[var(--color-canvas)] border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)]"
                              >
                                {ALL_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {STATUS_LABELS[s]}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(order.id!)}
                              className="inline-flex items-center gap-1 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>Delete</span>
                            </button>
                          </>
                        ) : (
                          order.status === 'pending' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleStatusChange(order.id!, 'cancelled', order)
                              }
                              className="text-xs text-[var(--color-danger)] hover:underline cursor-pointer disabled:opacity-40"
                            >
                              Cancel Order
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
