import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  DollarSign,
  Copy,
  Check,
  Shield,
  Send,
  RefreshCw,
  FileSpreadsheet,
  Layers,
  CheckCheck,
  Download,
  Upload,
  RotateCcw,
} from 'lucide-react';
import { OffCanvas, Alert, Button, FormField, CurrencyInput, Input } from './ui';
import { FeeConfig, PeriodLedger, VillageHeadProfile } from '../types';
import { computePeriodSummary } from '../utils/ledger';
import { copyToClipboard } from '../utils/storage';
import { formatVND } from '../utils/format';

interface CommunitySettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  communityName: string;
  ledger: PeriodLedger;
  profile: VillageHeadProfile;
  onSaveSettings: (communityName: string, feeConfig: FeeConfig) => void;
  onCollectAllRecorded: () => void;
  onRolloverPeriod: () => void;
  onExportCsv: () => void;
  onCopySummaryReport: () => void;
  onBackupJson: () => void;
  onRestoreJson: (raw: string) => void;
  onResetSampleData: () => void;
  onOpenPlayground?: () => void;
}

export const CommunitySettingsDrawer: React.FC<CommunitySettingsDrawerProps> = ({
  isOpen,
  onClose,
  communityName,
  ledger,
  profile,
  onSaveSettings,
  onCollectAllRecorded,
  onRolloverPeriod,
  onExportCsv,
  onCopySummaryReport,
  onBackupJson,
  onRestoreJson,
  onResetSampleData,
  onOpenPlayground,
}) => {
  const isClosed = ledger.status === 'closed';
  const summary = computePeriodSummary(ledger);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [copiedNotice, setCopiedNotice] = useState(false);
  const [nameDraft, setNameDraft] = useState(communityName);
  const [waterPrice, setWaterPrice] = useState<number>(
    ledger.feeConfig.waterPricePerM3
  );
  const [trashFee, setTrashFee] = useState<number>(ledger.feeConfig.trashFee);
  const [lightFee, setLightFee] = useState<number>(ledger.feeConfig.lightFee);
  const [dueDay, setDueDay] = useState<string>(String(ledger.feeConfig.dueDay));

  useEffect(() => {
    if (!isOpen) return;
    setNameDraft(communityName);
    setWaterPrice(ledger.feeConfig.waterPricePerM3);
    setTrashFee(ledger.feeConfig.trashFee);
    setLightFee(ledger.feeConfig.lightFee);
    setDueDay(String(ledger.feeConfig.dueDay));
    setCopiedNotice(false);
  }, [isOpen, communityName, ledger]);

  const parsedDueDay = Math.min(31, Math.max(1, parseInt(dueDay, 10) || 30));

  const isDirty =
    nameDraft.trim() !== communityName ||
    waterPrice !== ledger.feeConfig.waterPricePerM3 ||
    trashFee !== ledger.feeConfig.trashFee ||
    lightFee !== ledger.feeConfig.lightFee ||
    parsedDueDay !== ledger.feeConfig.dueDay;

  const bankLine = profile.bank
    ? `\n🏦 Chuyển khoản: ${profile.bank.bankShortName} - ${profile.bank.accountNumber} (${profile.bank.accountName})`
    : '';

  const defaultBroadcastNotice = `📢 THÔNG BÁO TỔ DÂN PHỐ (${ledger.label})
Kính gửi các hộ gia đình thuộc ${nameDraft.trim() || communityName},
Ban cán sự thông báo kỳ thu tiền sinh hoạt & tiền nước ${ledger.label}:
- Đơn giá nước sạch: ${formatVND(waterPrice)}/m³
- Phí vệ sinh & thu gom rác: ${formatVND(trashFee)}/hộ
- Tiền điện chiếu sáng cầu thang: ${formatVND(lightFee)}/hộ

Đề nghị các hộ hoàn thành trước ngày ${parsedDueDay} hàng tháng.${bankLine}
Trân trọng cảm ơn!
${profile.role}: ${profile.name} (P.${profile.room} - ĐT: ${profile.phone})`;

  const handleCopyNotice = async () => {
    const ok = await copyToClipboard(defaultBroadcastNotice);
    if (ok) {
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    }
  };

  const handleSaveFeeSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (isClosed) return;
    onSaveSettings(nameDraft.trim() || communityName, {
      waterPricePerM3: Math.max(0, waterPrice),
      trashFee: Math.max(0, trashFee),
      lightFee: Math.max(0, lightFee),
      dueDay: parsedDueDay,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onRestoreJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <OffCanvas
      isOpen={isOpen}
      onClose={onClose}
      title="Sổ Bộ & Cài Đặt Tổ Dân Phố"
      subtitle={`${communityName} · ${ledger.label}`}
      icon={<Settings className="w-4 h-4" />}
      width="md"
    >
      <div className="space-y-4">
        <Alert variant="info" title="Thông tin kỳ hoạt động">
          Kỳ đang xem: <strong>{ledger.label}</strong> (
          {isClosed ? 'Đã chốt sổ' : 'Đang mở'}) ·{' '}
          <strong>{summary.totalHouseholds} hộ sinh hoạt</strong>
          {summary.inactiveHouseholdsCount > 0
            ? ` (${summary.inactiveHouseholdsCount} phòng trống)`
            : ''}
          .
        </Alert>

        {/* Community & Pricing Rules Section */}
        <form
          onSubmit={handleSaveFeeSettings}
          className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
              <span>Tên khu & Biểu phí {ledger.label}</span>
            </div>
            {isDirty && !isClosed && (
              <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                Chưa lưu
              </span>
            )}
          </div>

          <div className="space-y-2.5 text-xs">
            <FormField label="Tên khu dân cư / tập thể">
              <Input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                disabled={isClosed}
                placeholder="VD: Tập thể Thanh Niên Xung Kích"
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <FormField label="Tiền nước sạch (đ/m³)">
                <CurrencyInput
                  value={waterPrice}
                  onChangeValue={setWaterPrice}
                  disabled={isClosed}
                  placeholder="12.000"
                />
              </FormField>

              <FormField label="Hạn thu hàng tháng (ngày)">
                <Input
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  disabled={isClosed}
                  addonLeft="Ngày"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <FormField label="Phí rác & vệ sinh (đ/hộ)">
                <CurrencyInput
                  value={trashFee}
                  onChangeValue={setTrashFee}
                  disabled={isClosed}
                  placeholder="50.000"
                />
              </FormField>

              <FormField label="Điện cầu thang (đ/hộ)">
                <CurrencyInput
                  value={lightFee}
                  onChangeValue={setLightFee}
                  disabled={isClosed}
                  placeholder="30.000"
                />
              </FormField>
            </div>
          </div>

          {!isClosed && (
            <div className="space-y-2">
              {isDirty && (
                <p className="text-[11px] text-amber-700 leading-snug">
                  Lưu ý: Thay đổi biểu phí sẽ tự động tính lại hóa đơn của các hộ đã ghi số nước trong {ledger.label}.
                </p>
              )}
              <Button
                type="submit"
                variant="primary"
                size="sm"
                fullWidth
                disabled={!isDirty}
              >
                Lưu cài đặt & áp dụng biểu phí
              </Button>
            </div>
          )}
        </form>

        {/* Broadcast message generator */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-900 font-bold text-xs flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 text-emerald-600" />
              Mẫu thông báo Zalo tổ dân phố
            </span>
          </div>

          <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-[11px] text-slate-700 leading-relaxed font-sans select-all whitespace-pre-wrap">
            {defaultBroadcastNotice}
          </div>

          <Button
            variant={copiedNotice ? 'primary' : 'secondary'}
            size="md"
            fullWidth
            onClick={handleCopyNotice}
            leftIcon={
              copiedNotice ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )
            }
          >
            {copiedNotice ? 'Đã sao chép bản tin' : 'Sao chép bản tin Zalo'}
          </Button>
        </div>

        {/* Quick Operations */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs space-y-2">
          <span className="text-slate-900 font-bold text-xs block mb-1">
            Thao tác sổ bộ & Báo cáo
          </span>

          {!isClosed && summary.unpaidHouseholdsCount > 0 && (
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={onCollectAllRecorded}
              leftIcon={<CheckCheck className="w-4 h-4" />}
            >
              Thu đủ {summary.unpaidHouseholdsCount} hộ đã ghi nước còn nợ
            </Button>
          )}

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={onExportCsv}
            leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
          >
            Xuất file CSV sổ thu chi ({ledger.label})
          </Button>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={onCopySummaryReport}
            leftIcon={<Send className="w-4 h-4 text-sky-600" />}
          >
            Sao chép tổng kết thu chi Zalo
          </Button>

          {!isClosed && (
            <Button
              variant="destructive"
              size="md"
              fullWidth
              onClick={onRolloverPeriod}
              leftIcon={<RefreshCw className="w-4 h-4" />}
            >
              Chốt sổ {ledger.label} & Mở kỳ mới
            </Button>
          )}
        </div>

        {/* Backup & Restore */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs space-y-2">
          <span className="text-slate-900 font-bold text-xs block mb-1">
            Sao lưu & Khôi phục dữ liệu
          </span>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={onBackupJson}
              leftIcon={<Download className="w-3.5 h-3.5 text-slate-600" />}
            >
              Tải sao lưu JSON
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              leftIcon={<Upload className="w-3.5 h-3.5 text-slate-600" />}
            >
              Khôi phục JSON
            </Button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          <Button
            variant="ghost"
            size="sm"
            fullWidth
            onClick={onResetSampleData}
            leftIcon={<RotateCcw className="w-3.5 h-3.5 text-slate-500" />}
          >
            Khôi phục dữ liệu mẫu ban đầu
          </Button>

          {import.meta.env.DEV && onOpenPlayground && (
            <div className="pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                fullWidth
                onClick={onOpenPlayground}
                leftIcon={<Layers className="w-4 h-4 text-emerald-600" />}
              >
                Mở UI/UX System Playground (DEV)
              </Button>
            </div>
          )}
        </div>

        {/* Security & Responsibility note */}
        <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl text-slate-500 text-[11px] leading-relaxed flex items-start gap-2">
          <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <span>
            Mọi thay đổi được tự động lưu cục bộ trên trình duyệt này. Nên tải
            file sao lưu JSON định kỳ để tránh mất dữ liệu khi đổi thiết bị.
          </span>
        </div>
      </div>
    </OffCanvas>
  );
};
