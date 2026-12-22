import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { BakeryItem, ProductVariant } from '../types/bakery';
import { formatINR } from '../utils/currency';
import { SafeImage } from './SafeImage';

interface ProductModalProps {
  item: BakeryItem | null;
  remainingQty?: number;
  canOrder: boolean;
  onClose: () => void;
  onAddToCart: (item: BakeryItem, variant: ProductVariant, quantity: number) => void;
}

export function ProductModal({
  item,
  remainingQty,
  canOrder,
  onClose,
  onAddToCart,
}: ProductModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    if (item) {
      setSelectedVariantId(item.variants[0]?.id ?? '');
      setQuantity(1);
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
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
  }, [item, onClose]);

  if (!item) return null;

  const selectedVariant =
    item.variants.find((v) => v.id === selectedVariantId) ?? item.variants[0];
  const unitPrice = item.price + (selectedVariant?.priceDelta ?? 0);
  const maxAllowed =
    typeof remainingQty === 'number' ? Math.max(remainingQty, 0) : 12;
  const soldOut = typeof remainingQty === 'number' && remainingQty <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1c1f1c]/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="relative w-full max-w-3xl bg-[var(--color-canvas)] border border-[var(--color-line)] rounded-[3px] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col md:flex-row animate-subtle-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-10 inline-flex items-center justify-center w-9 h-9 rounded-full bg-[var(--color-canvas)]/90 text-[var(--color-ink)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer"
          aria-label="Close product details"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>

        {item.image && (
          <div className="md:w-[48%] shrink-0 bg-[var(--color-surface)]">
            <SafeImage
              src={item.image}
              alt={item.imageAlt ?? item.name}
              fallbackLabel={item.name}
              className="w-full h-60 md:h-full object-cover"
            />
          </div>
        )}

        <div className="flex-1 p-6 sm:p-8 overflow-y-auto flex flex-col justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-ink-muted)] mb-2">
              <span>{item.category}</span>
              <span aria-hidden="true">·</span>
              <span>Out at {item.bakeTime}</span>
              {item.weight && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.weight}</span>
                </>
              )}
            </div>

            <div className="flex items-baseline justify-between gap-4 mb-3">
              <h2
                id="product-modal-title"
                className="font-display text-2xl sm:text-[28px] font-normal tracking-[-0.02em] text-[var(--color-ink)] leading-tight"
              >
                {item.name}
              </h2>
              <span className="text-lg font-semibold text-[var(--color-ink)] tabular-nums shrink-0">
                {formatINR(unitPrice)}
              </span>
            </div>

            <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--color-ink-muted)] mb-6">
              {item.description}
            </p>

            {/* Variant options */}
            {item.variants.length > 1 && (
              <div className="mb-5">
                <span className="block text-xs font-medium text-[var(--color-ink)] mb-2">
                  Select Option
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {item.variants.map((variant) => {
                    const active = variant.id === selectedVariant?.id;
                    const price = item.price + variant.priceDelta;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`px-3 py-2.5 text-left rounded-[3px] border text-sm transition-colors duration-150 cursor-pointer ${
                          active
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/6 text-[var(--color-ink)] font-medium'
                            : 'border-[var(--color-line)] bg-white text-[var(--color-ink-muted)] hover:border-[var(--color-ink)]/30 hover:text-[var(--color-ink)]'
                        }`}
                      >
                        <span className="block leading-tight">{variant.label}</span>
                        <span className="block text-xs tabular-nums mt-0.5 text-[var(--color-ink-muted)]">
                          {formatINR(price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ingredients & allergens */}
            <div className="border-t border-[var(--color-line)] pt-4 space-y-2.5 text-xs leading-relaxed">
              <div>
                <span className="font-semibold text-[var(--color-ink)]">Ingredients: </span>
                <span className="text-[var(--color-ink-muted)]">
                  {item.ingredients.join(', ')}
                </span>
              </div>
              {item.allergens.length > 0 && (
                <div>
                  <span className="font-semibold text-[var(--color-ink)]">Contains: </span>
                  <span className="text-[var(--color-ink-muted)]">
                    {item.allergens.join(', ')}
                  </span>
                </div>
              )}
              {item.dietary && item.dietary.length > 0 && (
                <div>
                  <span className="font-semibold text-[var(--color-ink)]">Dietary: </span>
                  <span className="text-[var(--color-ink-muted)]">
                    {item.dietary.join(' · ')}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Purchase module */}
          <div className="border-t border-[var(--color-line)] pt-5">
            {typeof remainingQty === 'number' && canOrder && (
              <p className="text-xs text-[var(--color-ink-muted)] mb-3 tabular-nums">
                {soldOut
                  ? 'Sold out for today’s batch.'
                  : `${remainingQty} remaining in today’s bake`}
              </p>
            )}

            {canOrder ? (
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-[var(--color-line)] bg-white rounded-[3px]">
                  <button
                    type="button"
                    disabled={quantity <= 1 || soldOut}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-10 h-11 inline-flex items-center justify-center text-[var(--color-ink)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                  <span className="w-9 text-center text-sm font-medium tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= maxAllowed || soldOut}
                    onClick={() => setQuantity((q) => Math.min(maxAllowed, q + 1))}
                    className="w-10 h-11 inline-flex items-center justify-center text-[var(--color-ink)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={soldOut}
                  onClick={() => {
                    onAddToCart(item, selectedVariant, quantity);
                    onClose();
                  }}
                  className="flex-1 h-11 px-5 text-sm font-medium text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] disabled:bg-[var(--color-ink-muted)]/40 rounded-[3px] transition-colors duration-150 tabular-nums cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {soldOut
                    ? 'Sold Out Today'
                    : `Add to Bag · ${formatINR(unitPrice * quantity)}`}
                </button>
              </div>
            ) : (
              <div className="text-sm text-[var(--color-ink-muted)] bg-[var(--color-surface)] px-4 py-3 rounded-[3px]">
                This special is scheduled for {item.dailySpecialDay ?? 'its bake day'}. Switch back to today’s bake to order online.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
