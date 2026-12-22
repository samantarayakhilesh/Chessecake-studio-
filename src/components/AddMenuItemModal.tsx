import { useEffect, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { BakeryItem, MenuCategory } from '../types/bakery';

interface AddMenuItemModalProps {
  isOpen: boolean;
  todayWeekday: string;
  onClose: () => void;
  onSaveItem: (item: BakeryItem) => void;
}

const CATEGORY_OPTIONS: MenuCategory[] = [
  'No Bake Cheesecake',
  'Burnt Basque',
  'Brownies',
  'Tiramisu',
  'Tres Leches',
  'Cookie Tins',
  'Arabian Kunafa',
  'Add-Ons',
];

const DIETARY_OPTIONS: ('Vegetarian' | 'Vegan' | 'Dairy-Free')[] = [
  'Vegetarian',
  'Vegan',
  'Dairy-Free',
];

export function AddMenuItemModal({
  isOpen,
  todayWeekday,
  onClose,
  onSaveItem,
}: AddMenuItemModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MenuCategory>('No Bake Cheesecake');
  const [priceInput, setPriceInput] = useState('');
  const [weight, setWeight] = useState('');
  const [bakeTime, setBakeTime] = useState('9:00 AM');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [ingredientsInput, setIngredientsInput] = useState('');
  const [allergensInput, setAllergensInput] = useState('');
  const [dietary, setDietary] = useState<('Vegetarian' | 'Vegan' | 'Dairy-Free')[]>([
    'Vegetarian',
  ]);
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [isDailySpecial, setIsDailySpecial] = useState(false);
  const [batchLimitInput, setBatchLimitInput] = useState('12');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  function resetForm() {
    setName('');
    setCategory('No Bake Cheesecake');
    setPriceInput('');
    setWeight('');
    setBakeTime('9:00 AM');
    setShortDescription('');
    setDescription('');
    setIngredientsInput('');
    setAllergensInput('');
    setDietary(['Vegetarian']);
    setImageDataUrl(undefined);
    setIsDailySpecial(false);
    setBatchLimitInput('12');
    setErrorMsg(null);
  }

  function handleToggleDietary(option: 'Vegetarian' | 'Vegan' | 'Dairy-Free') {
    setDietary((prev) =>
      prev.includes(option) ? prev.filter((o) => o !== option) : [...prev, option]
    );
  }

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('Please choose an image smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    const numericPrice = Number(priceInput);
    const trimmedShort = shortDescription.trim();

    if (!trimmedName) {
      setErrorMsg('Please enter an item name.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErrorMsg('Please enter a valid price in rupees (₹).');
      return;
    }
    if (!trimmedShort) {
      setErrorMsg('Please add a short tasting description.');
      return;
    }

    const parsedBatch = isDailySpecial ? Number(batchLimitInput) : undefined;
    const batchLimit =
      isDailySpecial && Number.isFinite(parsedBatch) && (parsedBatch ?? 0) > 0
        ? Math.floor(parsedBatch!)
        : isDailySpecial
          ? 12
          : undefined;

    const ingredients = ingredientsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allergens = allergensInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const newItem: BakeryItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      category,
      price: Math.round(numericPrice * 100) / 100,
      weight: weight.trim() || undefined,
      shortDescription: trimmedShort,
      description: description.trim() || trimmedShort,
      image: imageDataUrl,
      imageAlt: trimmedName,
      ingredients: ingredients.length > 0 ? ingredients : ['Baked fresh in-house daily'],
      allergens,
      dietary,
      bakeTime: bakeTime.trim() || '9:00 AM',
      isDailySpecial,
      batchLimit,
      isCustom: true,
      variants: [
        {
          id: 'standard',
          label: weight.trim() ? weight.trim() : 'Standard',
          priceDelta: 0,
        },
      ],
    };

    onSaveItem(newItem);
    resetForm();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#191c19]/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-item-modal-title"
    >
      <div
        className="w-full max-w-xl bg-[var(--color-canvas)] border border-[var(--color-line)] rounded-[3px] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col animate-subtle-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 sm:px-8 h-16 border-b border-[var(--color-line)] shrink-0">
          <h2
            id="add-item-modal-title"
            className="font-display text-2xl font-normal tracking-[-0.015em] text-[var(--color-ink)]"
          >
            Add <em className="italic">Menu Item</em>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-[3px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer"
            aria-label="Close add menu item form"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <form
          id="add-menu-item-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7">
              <label
                htmlFor="new-item-name"
                className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
              >
                Item Name *
              </label>
              <input
                id="new-item-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Basque Burnt Cheesecake"
                className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="new-item-price"
                className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
              >
                Price (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--color-ink-muted)]">
                  ₹
                </span>
                <input
                  id="new-item-price"
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="320"
                  className="w-full h-11 pl-7 pr-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] tabular-nums placeholder:text-[var(--color-ink-muted)]/60"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="new-item-category"
                className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
              >
                Category
              </label>
              <select
                id="new-item-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MenuCategory)}
                className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)]"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="new-item-weight"
                className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
              >
                Serving / Weight
              </label>
              <input
                id="new-item-weight"
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="150 g slice"
                className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
              />
            </div>

            <div>
              <label
                htmlFor="new-item-time"
                className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
              >
                Ready Time
              </label>
              <input
                id="new-item-time"
                type="text"
                value={bakeTime}
                onChange={(e) => setBakeTime(e.target.value)}
                placeholder="9:00 AM"
                className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="new-item-short"
              className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
            >
              Short Description *
            </label>
            <input
              id="new-item-short"
              type="text"
              required
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Caramelized crust with a velvety vanilla bean center."
              className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
            />
          </div>

          <div>
            <label
              htmlFor="new-item-desc"
              className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
            >
              Full Notes (Optional)
            </label>
            <textarea
              id="new-item-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Longer story or tasting notes shown when customers click this item..."
              className="w-full px-3 py-2.5 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-item-ingredients"
                className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
              >
                Ingredients (comma-separated)
              </label>
              <input
                id="new-item-ingredients"
                type="text"
                value={ingredientsInput}
                onChange={(e) => setIngredientsInput(e.target.value)}
                placeholder="Cream cheese, cream, vanilla, sugar"
                className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
              />
            </div>

            <div>
              <label
                htmlFor="new-item-allergens"
                className="block text-xs font-medium text-[var(--color-ink)] mb-1.5"
              >
                Allergens (comma-separated)
              </label>
              <input
                id="new-item-allergens"
                type="text"
                value={allergensInput}
                onChange={(e) => setAllergensInput(e.target.value)}
                placeholder="Dairy, Eggs"
                className="w-full h-11 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[var(--color-ink)] mb-2">
              Dietary
            </span>
            <div className="flex flex-wrap gap-3">
              {DIETARY_OPTIONS.map((opt) => {
                const checked = dietary.includes(opt);
                return (
                  <label
                    key={opt}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs border rounded-[3px] cursor-pointer transition-colors ${
                      checked
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/6 text-[var(--color-ink)] font-medium'
                        : 'border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleDietary(opt)}
                      className="accent-[var(--color-accent)]"
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Feature as daily special */}
          <div className="border-t border-[var(--color-line)] pt-4 space-y-3">
            <label className="flex items-center gap-2.5 text-sm text-[var(--color-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={isDailySpecial}
                onChange={(e) => setIsDailySpecial(e.target.checked)}
                className="accent-[var(--color-accent)] w-4 h-4"
              />
              <span>Also feature in today’s Daily Specials ({todayWeekday})</span>
            </label>

            {isDailySpecial && (
              <div className="pl-6">
                <label
                  htmlFor="new-item-batch"
                  className="block text-xs text-[var(--color-ink-muted)] mb-1"
                >
                  Daily Batch Quantity
                </label>
                <input
                  id="new-item-batch"
                  type="number"
                  min="1"
                  max="200"
                  value={batchLimitInput}
                  onChange={(e) => setBatchLimitInput(e.target.value)}
                  className="w-28 h-9 px-3 text-sm bg-white border border-[var(--color-line)] rounded-[3px] tabular-nums"
                />
              </div>
            )}
          </div>

          {/* Optional photo upload */}
          <div className="border-t border-[var(--color-line)] pt-4">
            <span className="block text-xs font-medium text-[var(--color-ink)] mb-2">
              Photo (Optional)
            </span>
            {imageDataUrl ? (
              <div className="flex items-center gap-4">
                <img
                  src={imageDataUrl}
                  alt="Preview"
                  className="w-20 h-16 object-cover rounded-[3px] border border-[var(--color-line)]"
                />
                <button
                  type="button"
                  onClick={() => setImageDataUrl(undefined)}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--color-danger)] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Remove photo</span>
                </button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[var(--color-ink)] bg-white border border-dashed border-[var(--color-line-strong)] hover:border-[var(--color-accent)] rounded-[3px] cursor-pointer transition-colors">
                <ImagePlus className="w-4 h-4 text-[var(--color-ink-muted)]" strokeWidth={1.75} />
                <span>Upload image (max 2 MB)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-[var(--color-danger)] bg-[#9f2a23]/8 px-3 py-2 rounded-[3px]">
              {errorMsg}
            </p>
          )}
        </form>

        <div className="border-t border-[var(--color-line)] px-6 sm:px-8 py-4 bg-[var(--color-canvas)] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="add-menu-item-form"
            className="px-5 py-2.5 text-[13px] font-medium text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors cursor-pointer"
          >
            Save to Menu
          </button>
        </div>
      </div>
    </div>
  );
}
