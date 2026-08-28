import React, { useState } from 'react';
import {
  X,
  Layers,
  FormInput,
  Sparkles,
  Inbox,
  AlertOctagon,
  ListFilter,
  CheckCircle2,
  RefreshCw,
  Phone,
  Droplet,
  Flame,
  Send,
  Eye,
  Sliders,
  BellRing,
} from 'lucide-react';
import {
  Button,
  FormField,
  Input,
  CurrencyInput,
  Textarea,
  Select,
  Checkbox,
  RadioGroup,
  Toggle,
  SegmentedControl,
  StatusBadge,
  Alert,
  Dialog,
  EmptyState,
  ErrorState,
  HouseholdRow,
  SearchFilterSort,
  Spinner,
  Skeleton,
  SummaryValuesSkeleton,
  HouseholdListSkeleton,
  ModalSheetSkeleton,
  DashboardSkeleton,
  ToastType,
} from './ui';

export interface UISystemPlaygroundProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (msg: string, type: ToastType, title?: string) => void;
}

type ShowcaseTab =
  | 'forms'
  | 'buttons'
  | 'rows'
  | 'feedback'
  | 'empty'
  | 'error'
  | 'search'
  | 'skeletons';

export const UISystemPlayground: React.FC<UISystemPlaygroundProps> = ({
  isOpen,
  onClose,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('forms');

  // Form State Demo
  const [textVal, setTextVal] = useState('Nguyễn Văn An');
  const [phoneVal, setPhoneVal] = useState('0912345678');
  const [currencyVal, setCurrencyVal] = useState<number>(130000);
  const [noteVal, setNoteVal] = useState('Đã đóng tạm ứng 50.000 đ');
  const [selectVal, setSelectVal] = useState('room_101');
  const [checkboxVal, setCheckboxVal] = useState(true);
  const [radioVal, setRadioVal] = useState('cash');
  const [toggleVal, setToggleVal] = useState(true);
  const [segVal, setSegVal] = useState('all');
  const [showFormErrors, setShowFormErrors] = useState(false);

  // Button State Demo
  const [btnLoading, setBtnLoading] = useState(false);

  // Search/Filter Demo
  const [searchQuery, setSearchQuery] = useState('');
  const [filterId, setFilterId] = useState('all');
  const [sortId, setSortId] = useState('room_asc');

  // Dialog Demos
  const [demoDialog, setDemoDialog] = useState<{
    isOpen: boolean;
    variant: 'danger' | 'warning' | 'info' | 'success';
    title: string;
    description: string;
  }>({
    isOpen: false,
    variant: 'info',
    title: '',
    description: '',
  });

  // Error retry simulation
  const [isRetryingError, setIsRetryingError] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-4xl h-[92vh] rounded-2xl border border-slate-200/90 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Playground Top Header (Distinct dev-friendly styling) */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base leading-tight font-display">
                  Trưởng Thôn UI/UX System Playground
                </h3>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  DEV-ONLY
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Môi trường kiểm thử độc lập cho các component, form states & tương tác
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Playground"
            className="w-8 h-8 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2 overflow-x-auto shrink-0 flex gap-1 select-none">
          {[
            { id: 'forms', label: '1. Form System', icon: FormInput },
            { id: 'buttons', label: '2. Button System', icon: Sparkles },
            { id: 'rows', label: '3. List & Rows', icon: Sliders },
            { id: 'search', label: '4. Search & Filter', icon: ListFilter },
            { id: 'feedback', label: '5. Feedback & Dialogs', icon: BellRing },
            { id: 'empty', label: '6. Empty States', icon: Inbox },
            { id: 'error', label: '7. Error & Recovery', icon: AlertOctagon },
            { id: 'skeletons', label: '8. Skeletons', icon: Eye },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ShowcaseTab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white text-emerald-800 shadow-2xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-8 bg-slate-50/40 text-slate-800 text-xs">
          {/* TAB 1: FORM SYSTEM */}
          {activeTab === 'forms' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              <div className="flex items-center justify-between bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Kiểm tra trạng thái Form & Validation
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Bật/tắt lỗi validation để xem hiển thị lỗi tại chỗ (field-level)
                  </p>
                </div>
                <Toggle
                  checked={showFormErrors}
                  onChange={setShowFormErrors}
                  label="Mô phỏng Lỗi"
                />
              </div>

              {/* Text Input */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Text & Phone Inputs
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    label="Họ tên chủ hộ"
                    required
                    helperText="Nhập đầy đủ họ và tên theo sổ bộ cư dân"
                    error={showFormErrors ? 'Vui lòng nhập tên chủ hộ' : undefined}
                  >
                    <Input
                      value={textVal}
                      onChange={(e) => setTextVal(e.target.value)}
                      placeholder="Ví dụ: Nguyễn Văn An"
                      error={showFormErrors}
                    />
                  </FormField>

                  <FormField
                    label="Số điện thoại Zalo"
                    optional
                    helperText="Dùng để gửi tin nhắn thông báo tiền nước"
                    error={
                      showFormErrors ? 'Số điện thoại phải đủ 10 số' : undefined
                    }
                  >
                    <Input
                      type="tel"
                      value={phoneVal}
                      onChange={(e) => setPhoneVal(e.target.value)}
                      placeholder="09xx xxx xxx"
                      leftIcon={<Phone className="w-4 h-4" />}
                      error={showFormErrors}
                    />
                  </FormField>
                </div>

                {/* Disabled State Demo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <FormField
                    label="Mã định danh căn hộ (Disabled)"
                    helperText="Trường thông tin do hệ thống tự sinh, không thể sửa"
                  >
                    <Input value="ID-P102-KĐT-A" disabled />
                  </FormField>

                  <FormField
                    label="Số phòng (Disabled có addon)"
                    helperText="Khóa theo danh sách tầng"
                  >
                    <Input value="102" addonLeft="Phòng" disabled />
                  </FormField>
                </div>
              </div>

              {/* Currency & Numeric Inputs */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Currency & Water Volume Inputs
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    label="Số tiền nộp (VNĐ)"
                    required
                    helperText="Định dạng số nguyên tự động phân tách hàng nghìn"
                    error={
                      showFormErrors
                        ? 'Số tiền nộp phải lớn hơn 0 đ'
                        : undefined
                    }
                  >
                    <CurrencyInput
                      value={currencyVal}
                      onChangeValue={(v) => setCurrencyVal(v)}
                      suffix="đ"
                      error={showFormErrors}
                    />
                  </FormField>

                  <FormField
                    label="Chỉ số nước tháng này"
                    required
                    helperText="Chỉ số mét khối ghi trên mặt đồng hồ"
                  >
                    <Input
                      type="number"
                      defaultValue={142}
                      addonRight="m³"
                      className="tabular-nums font-semibold text-right"
                    />
                  </FormField>
                </div>
              </div>

              {/* Select & Textarea */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Select & Textarea
                </h5>

                <FormField
                  label="Chọn căn hộ liên quan"
                  required
                  helperText="Danh sách các phòng thuộc tòa nhà A"
                >
                  <Select
                    value={selectVal}
                    onChange={(e) => setSelectVal(e.target.value)}
                    options={[
                      { value: 'room_101', label: 'Phòng 101 — Nguyễn Văn An' },
                      { value: 'room_102', label: 'Phòng 102 — Trần Thị Bình' },
                      { value: 'room_201', label: 'Phòng 201 — Lê Hoàng Cường' },
                      { value: 'room_202', label: 'Phòng 202 — Phạm Minh Đức (Khóa)', disabled: true },
                    ]}
                  />
                </FormField>

                <FormField
                  label="Ghi chú thu chi"
                  optional
                  helperText="Lưu ý đặc biệt (hẹn ngày nộp, đóng thừa chuyển tháng sau...)"
                >
                  <Textarea
                    value={noteVal}
                    onChange={(e) => setNoteVal(e.target.value)}
                    rows={2}
                    placeholder="Nhập ghi chú..."
                  />
                </FormField>
              </div>

              {/* Checkbox, Radio, Toggle & Segmented Control */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Toggles, Radio, Checkbox & Segmented Control
                </h5>

                {/* Segmented Control */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-900">
                    Phân loại hiển thị (Segmented Control)
                  </span>
                  <SegmentedControl
                    value={segVal}
                    onChange={setSegVal}
                    options={[
                      { value: 'all', label: 'Tất cả', badge: 42 },
                      { value: 'unpaid', label: 'Chưa nộp', badge: 6 },
                      { value: 'water', label: 'Cần ghi nước', badge: 8 },
                      { value: 'done', label: 'Đã hoàn thành' },
                    ]}
                  />
                </div>

                {/* Radio Group */}
                <div className="space-y-1.5 pt-2">
                  <span className="block text-xs font-semibold text-slate-900">
                    Hình thức thu tiền (Radio Group)
                  </span>
                  <RadioGroup
                    name="payment_method"
                    value={radioVal}
                    onChange={setRadioVal}
                    options={[
                      {
                        value: 'cash',
                        label: 'Tiền mặt trực tiếp',
                        description: 'Trưởng thôn nhận tiền mặt và cấp biên lai giấy',
                      },
                      {
                        value: 'transfer',
                        label: 'Chuyển khoản ngân hàng',
                        description: 'Cư dân chuyển khoản vào tài khoản tổ dân phố',
                      },
                      {
                        value: 'suspended',
                        label: 'Tạm hoãn thu kỳ này (Khóa)',
                        description: 'Căn hộ đang đi vắng dài hạn',
                        disabled: true,
                      },
                    ]}
                  />
                </div>

                {/* Checkbox & Toggle */}
                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <Checkbox
                    checked={checkboxVal}
                    onChange={(e) => setCheckboxVal(e.target.checked)}
                    label="Tự động gửi tin nhắn cảm ơn qua Zalo sau khi ghi thu"
                    description="Giúp cư dân an tâm và có bản sao lưu đối chiếu"
                  />
                  <Checkbox
                    checked={false}
                    disabled
                    label="Ủy nhiệm thu tự động qua tài khoản ngân hàng (Chưa hỗ trợ)"
                    description="Tính năng đang được phát triển"
                  />
                  <div className="pt-2 border-t border-slate-100">
                    <Toggle
                      checked={toggleVal}
                      onChange={setToggleVal}
                      label="Bật nhắc nhở định kỳ trên thanh thông báo"
                      subtitle="Tự động hiện cảnh báo khi đến ngày 25 hàng tháng"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BUTTON SYSTEM */}
          {activeTab === 'buttons' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              <div className="flex items-center justify-between bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Kiểm tra trạng thái Nút bấm (Button States)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Thử nghiệm loading, hover, disabled và các kích cỡ chuẩn
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setBtnLoading(!btnLoading)}
                >
                  {btnLoading ? 'Tắt Loading' : 'Bật Loading'}
                </Button>
              </div>

              {/* Button Variants */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Tất cả các biến thể (Variants)
                </h5>

                <div className="flex flex-wrap gap-2.5 items-center">
                  <Button variant="primary" isLoading={btnLoading}>
                    Primary (Xác nhận/Lưu)
                  </Button>
                  <Button variant="secondary" isLoading={btnLoading}>
                    Secondary (Hành động phụ)
                  </Button>
                  <Button variant="outline" isLoading={btnLoading}>
                    Outline
                  </Button>
                  <Button variant="ghost" isLoading={btnLoading}>
                    Ghost / Quiet
                  </Button>
                  <Button variant="destructive" isLoading={btnLoading}>
                    Destructive (Xóa/Chốt kỳ)
                  </Button>
                  <Button variant="destructive-outline" isLoading={btnLoading}>
                    Destructive Outline
                  </Button>
                </div>
              </div>

              {/* Button Sizes */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Kích cỡ chuẩn (Sizes)
                </h5>

                <div className="flex flex-wrap items-center gap-3">
                  <Button size="sm" variant="primary">
                    Small (36px)
                  </Button>
                  <Button size="md" variant="primary">
                    Medium (40px Default)
                  </Button>
                  <Button size="lg" variant="primary">
                    Large (44px Touch Target)
                  </Button>
                </div>
              </div>

              {/* Icon Buttons & Disabled */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-4">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Buttons with Icons & Disabled
                </h5>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="primary"
                    leftIcon={<Droplet className="w-3.5 h-3.5" />}
                  >
                    Ghi số nước
                  </Button>
                  <Button
                    variant="secondary"
                    rightIcon={<Send className="w-3.5 h-3.5" />}
                  >
                    Gửi Zalo
                  </Button>
                  <Button size="icon-sm" variant="secondary" aria-label="Gọi điện">
                    <Phone className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="icon-md" variant="secondary" aria-label="Làm mới">
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                  <Button variant="primary" disabled>
                    Nút bị khóa (Disabled)
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: LIST & ROWS */}
          {activeTab === 'rows' && (
            <div className="space-y-4 max-w-2xl mx-auto">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
                <h4 className="font-bold text-sm text-slate-900">
                  Hệ thống hàng danh sách chuẩn (HouseholdRow)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Đảm bảo độ nén thông tin cao, dễ đọc số liệu và có vùng chạm tối thiểu 44px
                </p>
              </div>

              <div className="space-y-2">
                <HouseholdRow
                  room="101"
                  residentName="Nguyễn Văn An"
                  phone="0912.345.678"
                  status="unpaid"
                  remainingAmount={130000}
                  waterUsage={14}
                  note="Hẹn nộp ngày 28"
                  onClick={() => onShowToast('Xem chi tiết phòng 101', 'info')}
                  onCall={() => onShowToast('Đang gọi cho bác An...', 'info')}
                  primaryActionLabel="Ghi thu"
                  onPrimaryAction={() =>
                    onShowToast('Đã thu tiền phòng 101', 'success')
                  }
                />

                <HouseholdRow
                  room="102"
                  residentName="Trần Thị Bình"
                  phone="0988.112.233"
                  status="paid"
                  remainingAmount={0}
                  waterUsage={18}
                  onClick={() => onShowToast('Xem chi tiết phòng 102', 'info')}
                  onCall={() => onShowToast('Đang gọi cho cô Bình...', 'info')}
                />

                <HouseholdRow
                  room="201"
                  residentName="Lê Hoàng Cường"
                  phone="0903.445.566"
                  status="pending_water"
                  remainingAmount={50000}
                  note="Chưa ghi số nước tháng này"
                  onClick={() => onShowToast('Xem chi tiết phòng 201', 'info')}
                  primaryActionLabel="Ghi nước"
                  primaryActionIcon={<Droplet className="w-3 h-3" />}
                  onPrimaryAction={() =>
                    onShowToast('Mở bảng nhập số nước', 'info')
                  }
                />

                <HouseholdRow
                  room="202"
                  residentName="Phạm Minh Đức"
                  phone="0932.778.899"
                  status="partial"
                  remainingAmount={65000}
                  waterUsage={12}
                  note="Đã nộp tạm ứng 50.000 đ"
                  isSelected
                  onClick={() => onShowToast('Phòng 202 đang được chọn', 'info')}
                />
              </div>
            </div>
          )}

          {/* TAB 4: SEARCH & FILTER */}
          {activeTab === 'search' && (
            <div className="space-y-4 max-w-2xl mx-auto">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
                <h4 className="font-bold text-sm text-slate-900">
                  Thanh tìm kiếm, Bộ lọc & Sắp xếp (SearchFilterSort)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Tương tác tìm kiếm tức thì, lọc theo trạng thái và xóa bộ lọc
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                <SearchFilterSort
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  filters={[
                    { id: 'all', label: 'Tất cả', count: 42 },
                    { id: 'unpaid', label: 'Chưa nộp', count: 6 },
                    { id: 'pending_water', label: 'Chưa ghi nước', count: 8 },
                    { id: 'floor_1', label: 'Tầng 1', count: 14 },
                    { id: 'floor_2', label: 'Tầng 2', count: 14 },
                  ]}
                  activeFilterId={filterId}
                  onFilterChange={setFilterId}
                  sortOptions={[
                    { id: 'room_asc', label: 'Xếp: Phòng A-Z' },
                    { id: 'debt_desc', label: 'Xếp: Nợ nhiều nhất' },
                    { id: 'water_desc', label: 'Xếp: Dùng nước cao' },
                  ]}
                  activeSortId={sortId}
                  onSortChange={setSortId}
                  totalResults={42}
                  filteredCount={filterId === 'unpaid' ? 6 : filterId === 'pending_water' ? 8 : 42}
                  onClearAll={() => {
                    setSearchQuery('');
                    setFilterId('all');
                  }}
                />
              </div>

              {/* Empty search simulation */}
              {searchQuery && (
                <EmptyState
                  preset="no_search_results"
                  description={`Không có hộ dân nào khớp với từ khóa "${searchQuery}".`}
                  action={{
                    label: 'Xóa tìm kiếm',
                    onClick: () => setSearchQuery(''),
                  }}
                />
              )}
            </div>
          )}

          {/* TAB 5: FEEDBACK & DIALOGS */}
          {activeTab === 'feedback' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              {/* Alert Banners */}
              <div className="space-y-3">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Khung thông báo ngữ cảnh (Alerts)
                </h5>

                <Alert
                  variant="warning"
                  title="Nhắc nhở kỳ thu Tháng 08/2026"
                  action={{
                    label: 'Ghi ngay',
                    onClick: () =>
                      onShowToast('Mở chức năng ghi nước', 'info'),
                  }}
                >
                  Hiện còn 8 hộ dân chưa ghi chỉ số nước sạch. Hạn chốt sổ là ngày 30.
                </Alert>

                <Alert
                  variant="success"
                  title="Hoàn thành thu tiền"
                  onClose={() => onShowToast('Đã đóng thông báo', 'info')}
                >
                  Tất cả các hộ thuộc tầng 1 đã hoàn thành nộp đủ các khoản phí sinh hoạt.
                </Alert>

                <Alert variant="danger" title="Phát hiện chỉ số nước bất thường">
                  Phòng 304 sử dụng 48 m³ (tăng đột biến 300% so với tháng trước).
                </Alert>
              </div>

              {/* Toast Triggers */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Thông báo nổi (Toasts)
                </h5>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onShowToast('Đã lưu chỉ số nước 142 m³!', 'success', 'Thành công')
                    }
                  >
                    Toast Thành công
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onShowToast('Chưa nhập đủ thông tin số phòng', 'warning', 'Cảnh báo')
                    }
                  >
                    Toast Cảnh báo
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onShowToast('Lỗi đường truyền máy chủ', 'error', 'Thất bại')
                    }
                  >
                    Toast Lỗi
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onShowToast('Đã chuyển sang kỳ Tháng 09/2026', 'info', 'Thông tin')
                    }
                  >
                    Toast Thông tin
                  </Button>
                </div>
              </div>

              {/* Dialog Triggers */}
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Hộp thoại xác nhận (Confirm Dialogs)
                </h5>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      setDemoDialog({
                        isOpen: true,
                        variant: 'info',
                        title: 'Đồng bộ dữ liệu sang Zalo?',
                        description:
                          'Thông báo chi tiết tiền thu sẽ được gửi tự động tới các hộ đã kết nối số điện thoại.',
                      })
                    }
                  >
                    Dialog Xác nhận chuẩn
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      setDemoDialog({
                        isOpen: true,
                        variant: 'danger',
                        title: 'Xóa bản ghi số nước kỳ cũ?',
                        description:
                          'Hành động này sẽ xóa vĩnh viễn dữ liệu nước tháng trước và không thể khôi phục lại.',
                      })
                    }
                  >
                    Dialog Cảnh báo nguy hiểm (Destructive)
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: EMPTY STATES */}
          {activeTab === 'empty' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
                <h4 className="font-bold text-sm text-slate-900">
                  Trạng thái trống chuẩn (Empty States)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Thiết kế điềm tĩnh, hữu ích, không dùng hình minh họa quá lớn gây xao nhãng
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <EmptyState preset="no_attention" />
                <EmptyState preset="all_water_recorded" />
                <EmptyState preset="all_paid" />
                <EmptyState
                  preset="no_activity"
                  action={{
                    label: 'Tạo khoản thu mới',
                    onClick: () => onShowToast('Tạo khoản thu mới', 'info'),
                  }}
                />
              </div>
            </div>
          )}

          {/* TAB 7: ERROR & RECOVERY */}
          {activeTab === 'error' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
                <h4 className="font-bold text-sm text-slate-900">
                  Trạng thái lỗi & Khôi phục (Error & Recovery States)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Luôn trả lời rõ: Chuyện gì đã xảy ra? Dữ liệu có an toàn không? Tiếp theo làm gì?
                </p>
              </div>

              {/* Full Card Error */}
              <ErrorState
                type="failed_save"
                actionNext="Kiểm tra kết nối mạng và bấm nút bên dưới để thử gửi lại."
                isRetrying={isRetryingError}
                onRetry={() => {
                  setIsRetryingError(true);
                  setTimeout(() => {
                    setIsRetryingError(false);
                    onShowToast('Đã lưu dữ liệu thành công sau khi thử lại!', 'success');
                  }, 800);
                }}
                onDismiss={() => onShowToast('Đã bỏ qua cảnh báo lỗi', 'info')}
              />

              {/* Compact In-line Errors */}
              <div className="space-y-2.5">
                <h5 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Lỗi dạng biểu ngữ nhỏ (Compact Banners)
                </h5>

                <ErrorState
                  type="network_error"
                  compact
                  onRetry={() =>
                    onShowToast('Đang kết nối lại mạng...', 'info')
                  }
                />

                <ErrorState
                  type="stale_data"
                  compact
                  onRetry={() =>
                    onShowToast('Đang làm mới dữ liệu mới nhất...', 'success')
                  }
                />
              </div>
            </div>
          )}

          {/* TAB 8: SKELETONS */}
          {activeTab === 'skeletons' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
                <h4 className="font-bold text-sm text-slate-900">
                  Khung xương tải trang (Skeleton & Loading States)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Giữ cố định bố cục, chống giật khung hình (Layout Shift) khi dữ liệu đang tải
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <span className="font-semibold text-xs text-slate-500 block mb-2">
                    Khung xương Dải tài chính tháng:
                  </span>
                  <SummaryValuesSkeleton />
                </div>

                <div>
                  <span className="font-semibold text-xs text-slate-500 block mb-2">
                    Khung xương Danh sách hộ dân:
                  </span>
                  <HouseholdListSkeleton count={3} />
                </div>

                <div>
                  <span className="font-semibold text-xs text-slate-500 block mb-2">
                    Khung xương Biểu mẫu / Modal:
                  </span>
                  <div className="bg-white border border-slate-200/80 rounded-xl">
                    <ModalSheetSkeleton />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="bg-slate-100 border-t border-slate-200 px-4 sm:px-6 py-2.5 flex items-center justify-between text-[11px] text-slate-600 shrink-0">
          <span>
            Hệ thống Design System Trưởng Thôn · Phiên bản thiết kế tương tác v1.2
          </span>
          <Button size="sm" variant="secondary" onClick={onClose}>
            Đóng bảng kiểm thử
          </Button>
        </div>
      </div>

      {/* Demo Dialog render */}
      <Dialog
        isOpen={demoDialog.isOpen}
        onClose={() => setDemoDialog((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => {
          setDemoDialog((prev) => ({ ...prev, isOpen: false }));
          onShowToast('Đã xác nhận hành động trong hộp thoại', 'success');
        }}
        title={demoDialog.title}
        description={demoDialog.description}
        variant={demoDialog.variant}
      />
    </div>
  );
};
