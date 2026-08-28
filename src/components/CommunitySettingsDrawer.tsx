import React, { useState } from 'react';
import {
  Settings,
  DollarSign,
  Copy,
  Check,
  Building,
  Droplet,
  Flame,
  Shield,
  Send,
  RefreshCw,
  FileSpreadsheet,
  Layers,
} from 'lucide-react';
import { OffCanvas, Alert, Button, FormField, CurrencyInput } from './ui';
import { CommunityContext, VillageHeadProfile } from '../types';

interface CommunitySettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  community: CommunityContext;
  profile: VillageHeadProfile;
  onTriggerBatchReminder: () => void;
  onOpenConfirmDialog: () => void;
  onExportReport: () => void;
  onOpenPlayground?: () => void;
}

export const CommunitySettingsDrawer: React.FC<CommunitySettingsDrawerProps> = ({
  isOpen,
  onClose,
  community,
  profile,
  onOpenConfirmDialog,
  onExportReport,
  onOpenPlayground,
}) => {
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [waterPrice, setWaterPrice] = useState<number | undefined>(12000);
  const [trashFee, setTrashFee] = useState<number | undefined>(50000);
  const [lightFee, setLightFee] = useState<number | undefined>(30000);

  const defaultBroadcastNotice = `📢 THÔNG BÁO TỔ DÂN PHỐ (${community.period})
Kính gửi các hộ gia đình thuộc ${community.name},
Ban cán sự tổ dân phố thông báo kỳ thu tiền phí sinh hoạt & tiền nước ${community.period}:
- Đơn giá nước sạch: ${(waterPrice || 0).toLocaleString('vi-VN')}đ/m³
- Phí vệ sinh & thu gom rác: ${(trashFee || 0).toLocaleString('vi-VN')}đ/hộ
- Tiền điện chiếu sáng cầu thang: ${(lightFee || 0).toLocaleString('vi-VN')}đ/hộ

Đề nghị các hộ hoàn thành trước ngày 30 hàng tháng.
Trân trọng cảm ơn!
Trưởng thôn: ${profile.name} (P.${profile.room} - ĐT: ${profile.phone})`;

  const handleCopyNotice = () => {
    navigator.clipboard.writeText(defaultBroadcastNotice);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  return (
    <OffCanvas
      isOpen={isOpen}
      onClose={onClose}
      title="Sổ Bộ & Cài Đặt Tổ Dân Phố"
      subtitle={community.name}
      icon={<Settings className="w-4 h-4" />}
      width="md"
    >
      <div className="space-y-4">
        {/* Context Alert */}
        <Alert variant="info" title="Thông tin kỳ hoạt động">
          Kỳ hiện tại: <strong>{community.period}</strong> · Tổng cộng{' '}
          <strong>{community.totalHouseholds} hộ gia đình</strong>.
        </Alert>

        {/* Pricing Rules Section */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
            <span>Biểu phí định mức hàng tháng</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <FormField label="Tiền nước sạch (đ/m³)">
              <CurrencyInput
                value={waterPrice}
                onChange={setWaterPrice}
                placeholder="12.000"
              />
            </FormField>

            <FormField label="Phí rác & vệ sinh xóm (đ/hộ)">
              <CurrencyInput
                value={trashFee}
                onChange={setTrashFee}
                placeholder="50.000"
              />
            </FormField>

            <FormField label="Điện cầu thang & đèn sân (đ/hộ)">
              <CurrencyInput
                value={lightFee}
                onChange={setLightFee}
                placeholder="30.000"
              />
            </FormField>
          </div>
        </div>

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
            Thao tác dữ liệu & Kỳ thu
          </span>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={onExportReport}
            leftIcon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
          >
            Xuất sổ thu chi {community.period}
          </Button>

          <Button
            variant="destructive"
            size="md"
            fullWidth
            onClick={onOpenConfirmDialog}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Chốt kỳ & Khởi tạo kỳ mới
          </Button>

          {onOpenPlayground && (
            <div className="pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                fullWidth
                onClick={onOpenPlayground}
                leftIcon={<Layers className="w-4 h-4 text-emerald-600" />}
              >
                Mở UI/UX System Playground
              </Button>
            </div>
          )}
        </div>

        {/* Security & Responsibility note */}
        <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl text-slate-500 text-[11px] leading-relaxed flex items-start gap-2">
          <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <span>
            Sổ tay Trưởng Thôn tự động lưu trữ và đồng bộ cục bộ để đảm bảo an
            toàn thông tin đời sống cư dân khu tập thể.
          </span>
        </div>
      </div>
    </OffCanvas>
  );
};
