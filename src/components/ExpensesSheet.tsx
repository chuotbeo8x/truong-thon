import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Plus,
  Trash2,
  Send,
  Edit3,
  Check,
  X,
} from 'lucide-react';
import { ExpenseCategory, PeriodLedger, VillageHeadProfile } from '../types';
import {
  computePeriodSummary,
  EXPENSE_CATEGORY_LABELS,
} from '../utils/ledger';
import { formatVND } from '../utils/format';
import {
  BottomSheet,
  Button,
  FormField,
  Input,
  CurrencyInput,
  Select,
  Alert,
  EmptyState,
} from './ui';

interface ExpensesSheetProps {
  isOpen: boolean;
  onClose: () => void;
  communityName: string;
  ledger: PeriodLedger;
  profile: VillageHeadProfile;
  onUpdateOpeningBalance: (amount: number) => void;
  onAddExpense: (data: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    date: string;
    note?: string;
  }) => void;
  onDeleteExpense: (expenseId: string) => void;
  onCopySummaryReport: () => void;
}

const categoryBadgeColors: Record<ExpenseCategory, string> = {
  water_master: 'bg-sky-100 text-sky-800 border-sky-200',
  electricity: 'bg-amber-100 text-amber-800 border-amber-200',
  sanitation: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  maintenance: 'bg-violet-100 text-violet-800 border-violet-200',
  other: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const ExpensesSheet: React.FC<ExpensesSheetProps> = ({
  isOpen,
  onClose,
  communityName,
  ledger,
  onUpdateOpeningBalance,
  onAddExpense,
  onDeleteExpense,
  onCopySummaryReport,
}) => {
  const isClosed = ledger.status === 'closed';
  const summary = computePeriodSummary(ledger);

  const [isEditingOpening, setIsEditingOpening] = useState(false);
  const [openingDraft, setOpeningDraft] = useState(ledger.openingBalance);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('maintenance');
  const [amount, setAmount] = useState<number>(0);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setIsEditingOpening(false);
    setOpeningDraft(ledger.openingBalance);
    setFormError('');
  }, [isOpen, ledger.openingBalance, ledger.id]);

  if (!isOpen) return null;

  const sortedExpenses = [...ledger.expenses].sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  const handleSaveOpening = () => {
    onUpdateOpeningBalance(Math.max(0, openingDraft));
    setIsEditingOpening(false);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isClosed) return;
    if (!title.trim()) {
      setFormError('Vui lòng nhập nội dung khoản chi');
      return;
    }
    if (amount <= 0) {
      setFormError('Số tiền chi phải lớn hơn 0 đ');
      return;
    }

    onAddExpense({
      title: title.trim(),
      category,
      amount,
      date: date || new Date().toISOString().slice(0, 10),
      note: note.trim() || undefined,
    });
    setTitle('');
    setAmount(0);
    setNote('');
    setFormError('');
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={`Sổ chi chung & Quỹ ${ledger.label}`}
      subtitle={communityName}
      icon={<Wallet className="w-4 h-4" />}
      maxHeight="max-h-[92vh]"
    >
      <div className="space-y-4">
        {/* Fund Balance Summary Card */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Tồn quỹ đầu kỳ</span>
            {isEditingOpening && !isClosed ? (
              <div className="flex items-center gap-1.5">
                <div className="w-36">
                  <CurrencyInput
                    value={openingDraft}
                    onChangeValue={setOpeningDraft}
                    className="min-h-[32px] py-1 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSaveOpening}
                  aria-label="Lưu tồn đầu kỳ"
                  className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingOpening(false);
                    setOpeningDraft(ledger.openingBalance);
                  }}
                  aria-label="Hủy"
                  className="w-7 h-7 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatVND(ledger.openingBalance)}
                </span>
                {!isClosed && (
                  <button
                    type="button"
                    onClick={() => setIsEditingOpening(true)}
                    title="Chỉnh tồn quỹ đầu kỳ"
                    aria-label="Chỉnh tồn quỹ đầu kỳ"
                    className="p-1 rounded hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-600">+ Đã thu của cư dân</span>
            <span className="font-semibold text-emerald-700 tabular-nums">
              +{formatVND(summary.totalCollected)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-600">- Tổng đã chi chung</span>
            <span className="font-semibold text-rose-700 tabular-nums">
              -{formatVND(summary.totalExpenses)}
            </span>
          </div>

          <div className="pt-2.5 border-t border-slate-200 flex items-baseline justify-between">
            <span className="font-bold text-slate-800 uppercase tracking-wide">
              Tồn quỹ hiện tại
            </span>
            <span
              className={`text-lg font-bold font-display tabular-nums ${
                summary.closingBalance >= 0 ? 'text-slate-900' : 'text-rose-700'
              }`}
            >
              {formatVND(summary.closingBalance)}
            </span>
          </div>
        </div>

        {/* Copy Zalo Summary CTA */}
        <Button
          variant="secondary"
          size="md"
          fullWidth
          onClick={onCopySummaryReport}
          leftIcon={<Send className="w-3.5 h-3.5 text-emerald-600" />}
        >
          Sao chép báo cáo công khai thu chi Zalo
        </Button>

        {/* Add Expense Form */}
        {isClosed ? (
          <Alert variant="info">
            Kỳ {ledger.label} đã chốt sổ, các khoản chi đang ở chế độ xem lại.
          </Alert>
        ) : (
          <form
            onSubmit={handleAddSubmit}
            className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-2.5"
          >
            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>Thêm khoản chi chung</span>
            </div>

            <FormField label="Nội dung chi" required error={formError}>
              <Input
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFormError('');
                }}
                placeholder="VD: Sửa phao bồn nước mái, mua bóng đèn..."
                error={Boolean(formError && !title.trim())}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <FormField label="Danh mục">
                <Select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ExpenseCategory)
                  }
                  options={(
                    Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]
                  ).map((cat) => ({
                    value: cat,
                    label: EXPENSE_CATEGORY_LABELS[cat],
                  }))}
                />
              </FormField>

              <FormField label="Số tiền" required>
                <CurrencyInput
                  value={amount}
                  onChangeValue={(val) => {
                    setAmount(val);
                    setFormError('');
                  }}
                />
              </FormField>

              <FormField label="Ngày chi">
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </FormField>
            </div>

            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú hóa đơn / người thực hiện (tùy chọn)..."
            />

            <Button type="submit" variant="primary" size="md" fullWidth>
              Ghi khoản chi
            </Button>
          </form>
        )}

        {/* Expenses List */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Danh sách khoản chi ({sortedExpenses.length})
          </h4>

          {sortedExpenses.length === 0 ? (
            <EmptyState
              preset="no_activity"
              compact
              title="Chưa có khoản chi chung nào"
              description={`Các khoản trả tiền nước tổng, điện cầu thang, rác hoặc sửa chữa trong ${ledger.label} sẽ hiện ở đây.`}
            />
          ) : (
            <div className="space-y-1.5">
              {sortedExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="bg-white border border-slate-200/80 rounded-xl p-3 flex items-start justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-xs text-slate-900">
                        {exp.title}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                          categoryBadgeColors[exp.category]
                        }`}
                      >
                        {EXPENSE_CATEGORY_LABELS[exp.category]}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Ngày {exp.date}
                      {exp.note ? ` · ${exp.note}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-xs sm:text-sm text-rose-700 font-display tabular-nums">
                      -{formatVND(exp.amount)}
                    </span>
                    {!isClosed && (
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label={`Xóa khoản chi ${exp.title}`}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
