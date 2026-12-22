import { useEffect, useState } from 'react';
import { Trash2, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  addStaffMember,
  removeStaffMember,
  subscribeToStaffMembers,
} from '../lib/bakeryService';
import { ADMIN_EMAIL } from '../lib/firebase';
import { StaffMember } from '../types/bakery';

interface StaffAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export function StaffAccessModal({
  isOpen,
  onClose,
  onNotify,
}: StaffAccessModalProps) {
  const { user, isOwner } = useAuth();
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !isOwner) return;
    setLoading(true);
    const unsubscribe = subscribeToStaffMembers((list) => {
      setMembers(list);
      setLoading(false);
    });
    return unsubscribe;
  }, [isOpen, isOwner]);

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

  if (!isOpen || !isOwner) return null;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setErrorMsg('Please enter the staff member’s name.');
      return;
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setErrorMsg('Please enter a valid Google email address.');
      return;
    }
    if (normalizedEmail === ADMIN_EMAIL.toLowerCase()) {
      setErrorMsg('This email is already the studio owner.');
      return;
    }
    if (members.some((m) => m.email.toLowerCase() === normalizedEmail)) {
      setErrorMsg('This email already has staff access.');
      return;
    }
    if (!user) return;

    try {
      setSubmitting(true);
      await addStaffMember(normalizedEmail, cleanName, user.uid);
      setName('');
      setEmail('');
      onNotify?.(`Added ${cleanName} to staff access`);
    } catch {
      setErrorMsg('Could not add staff member right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(member: StaffMember) {
    setErrorMsg(null);
    setBusyEmail(member.email);
    try {
      await removeStaffMember(member.email);
      onNotify?.(`Removed ${member.name} from staff access`);
    } catch {
      setErrorMsg('Could not remove staff member right now.');
    } finally {
      setBusyEmail(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1c1f1c]/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-access-title"
    >
      <div
        className="w-full max-w-lg bg-[var(--color-canvas)] border border-[var(--color-line)] rounded-[3px] overflow-hidden shadow-2xl max-h-[88vh] flex flex-col animate-subtle-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 h-16 border-b border-[var(--color-line)] shrink-0">
          <h2
            id="staff-access-title"
            className="font-display text-2xl font-normal tracking-[-0.015em] text-[var(--color-ink)]"
          >
            Staff Access
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-[3px] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer"
            aria-label="Close staff access panel"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
            Add staff Google email addresses so they can sign in and access{' '}
            <strong className="text-[var(--color-ink)] font-medium">Inventory</strong>,{' '}
            <strong className="text-[var(--color-ink)] font-medium">Studio Orders</strong>, and{' '}
            <strong className="text-[var(--color-ink)] font-medium">Add Menu Item</strong>. Only the studio owner can add or remove staff.
          </p>

          <form onSubmit={(e) => void handleAdd(e)} className="space-y-3 border-b border-[var(--color-line)] pb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="staff-name"
                  className="block text-[11px] font-medium text-[var(--color-ink-muted)] mb-1"
                >
                  Name
                </label>
                <input
                  id="staff-name"
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  className="w-full h-10 px-3 text-sm bg-white border border-[var(--color-line-strong)] focus:border-[var(--color-ink)] rounded-[3px] outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-email"
                  className="block text-[11px] font-medium text-[var(--color-ink-muted)] mb-1"
                >
                  Google Email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  maxLength={150}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@gmail.com"
                  className="w-full h-10 px-3 text-sm bg-white border border-[var(--color-line-strong)] focus:border-[var(--color-ink)] rounded-[3px] outline-none"
                />
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-[var(--color-danger)]">{errorMsg}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{submitting ? 'Adding...' : 'Add Staff Member'}</span>
            </button>
          </form>

          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--color-ink-muted)] mb-2">
              Authorized Accounts
            </p>

            <div className="divide-y divide-[var(--color-line)] border-t border-b border-[var(--color-line)]">
              {/* Studio Owner */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-ink)] truncate">
                    Studio Owner
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)] truncate">
                    {ADMIN_EMAIL}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-[var(--color-wheat)] shrink-0">
                  Owner
                </span>
              </div>

              {loading ? (
                <p className="py-4 text-xs text-[var(--color-ink-muted)]">
                  Loading staff list...
                </p>
              ) : members.length === 0 ? (
                <p className="py-4 text-xs text-[var(--color-ink-muted)]">
                  No additional staff members added yet.
                </p>
              ) : (
                members.map((member) => (
                  <div
                    key={member.email}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--color-ink)] truncate">
                        {member.name}
                      </p>
                      <p className="text-xs text-[var(--color-ink-muted)] truncate">
                        {member.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyEmail === member.email}
                      onClick={() => void handleRemove(member)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Remove</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
