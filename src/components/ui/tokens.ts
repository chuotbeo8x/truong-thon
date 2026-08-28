/**
 * Trưởng Thôn UI Design Tokens & Shared Primitives
 * Compact, accessible, high-contrast tokens optimized for dense communal operations.
 */

export const tokens = {
  // Focus ring style for full keyboard accessibility
  focusRing:
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 focus-visible:ring-offset-white',

  // Interactive base with subtle press scale and hover transition
  interactive:
    'transition-all duration-150 active:scale-[0.98] select-none cursor-pointer',

  // Common borders and containers
  surface: {
    card: 'bg-white border border-slate-200/80 rounded-xl shadow-2xs',
    cardInteractive:
      'bg-white border border-slate-200/80 hover:border-slate-300 rounded-xl shadow-2xs hover:shadow-xs transition-all duration-150',
    panel: 'bg-white border border-slate-200 rounded-2xl shadow-xl',
    subtle: 'bg-slate-50 border border-slate-200/60 rounded-lg',
  },

  // Semantic statuses (Text + Background + Border + Icon style)
  status: {
    paid: {
      bg: 'bg-emerald-50 text-emerald-800 border-emerald-200/70',
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      dot: 'bg-emerald-500',
      label: 'Đã nộp đủ',
    },
    unpaid: {
      bg: 'bg-rose-50 text-rose-800 border-rose-200/70',
      badge: 'bg-rose-100 text-rose-800 border-rose-300',
      dot: 'bg-rose-500',
      label: 'Chưa nộp',
    },
    partial: {
      bg: 'bg-amber-50 text-amber-900 border-amber-200/70',
      badge: 'bg-amber-100 text-amber-900 border-amber-300',
      dot: 'bg-amber-500',
      label: 'Nộp một phần',
    },
    pending_water: {
      bg: 'bg-sky-50 text-sky-800 border-sky-200/70',
      badge: 'bg-sky-100 text-sky-800 border-sky-300',
      dot: 'bg-sky-500',
      label: 'Chưa ghi nước',
    },
    urgent: {
      bg: 'bg-rose-50 text-rose-900 border-rose-300',
      badge: 'bg-rose-600 text-white border-transparent',
      dot: 'bg-rose-600',
      label: 'Cần xử lý gấp',
    },
    neutral: {
      bg: 'bg-slate-100 text-slate-700 border-slate-200',
      badge: 'bg-slate-200 text-slate-800 border-slate-300',
      dot: 'bg-slate-400',
      label: 'Bình thường',
    },
  },
} as const;

/** Formats a numeric amount to Vietnamese Dong string (e.g. 130.000 đ) */
export function formatVND(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

/** Formats water volume (e.g. 14 m³) */
export function formatWater(m3: number): string {
  return `${m3.toLocaleString('vi-VN')} m³`;
}
