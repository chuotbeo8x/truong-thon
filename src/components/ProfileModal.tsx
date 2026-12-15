import React, { useState, useEffect } from 'react';
import { User, Phone, Home, ShieldCheck, Landmark } from 'lucide-react';
import { VillageHeadProfile } from '../types';
import { getInitials, isValidVietnamesePhone } from '../utils/format';
import { VIETNAM_BANKS } from '../utils/vietqr';
import { Modal, FormField, Input, Select, Button } from './ui';

interface ProfileModalProps {
  profile: VillageHeadProfile;
  isOpen: boolean;
  onClose: () => void;
  onSaveProfile?: (updated: VillageHeadProfile) => void;
}

const PRONOUN_OPTIONS = [
  { value: 'bác', label: 'bác' },
  { value: 'em', label: 'em' },
  { value: 'chú', label: 'chú' },
  { value: 'cô', label: 'cô' },
  { value: 'anh', label: 'anh' },
  { value: 'chị', label: 'chị' },
  { value: 'tôi', label: 'tôi' },
];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  isOpen,
  onClose,
  onSaveProfile,
}) => {
  const [name, setName] = useState(profile.name);
  const [pronoun, setPronoun] = useState(profile.pronoun || 'bác');
  const [role, setRole] = useState(profile.role);
  const [phone, setPhone] = useState(profile.phone);
  const [room, setRoom] = useState(profile.room);
  const [term, setTerm] = useState(profile.term || '');

  const [bankBin, setBankBin] = useState(profile.bank?.bankBin || '');
  const [accountNumber, setAccountNumber] = useState(
    profile.bank?.accountNumber || ''
  );
  const [accountName, setAccountName] = useState(
    profile.bank?.accountName || ''
  );

  const [isEditing, setIsEditing] = useState(false);
  const [nameError, setNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [roomError, setRoomError] = useState('');
  const [bankError, setBankError] = useState('');

  const resetForm = () => {
    setName(profile.name);
    setPronoun(profile.pronoun || 'bác');
    setRole(profile.role);
    setPhone(profile.phone);
    setRoom(profile.room);
    setTerm(profile.term || '');
    setBankBin(profile.bank?.bankBin || '');
    setAccountNumber(profile.bank?.accountNumber || '');
    setAccountName(profile.bank?.accountName || '');
    setNameError('');
    setPhoneError('');
    setRoomError('');
    setBankError('');
    setIsEditing(false);
  };

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    let hasErr = false;
    if (!name.trim()) {
      setNameError('Vui lòng nhập họ và tên Trưởng thôn');
      hasErr = true;
    } else {
      setNameError('');
    }

    if (!room.trim()) {
      setRoomError('Vui lòng nhập số phòng');
      hasErr = true;
    } else {
      setRoomError('');
    }

    if (!phone.trim()) {
      setPhoneError('Vui lòng nhập số điện thoại');
      hasErr = true;
    } else if (!isValidVietnamesePhone(phone.trim())) {
      setPhoneError('Số điện thoại không hợp lệ (cần 10 số, VD: 0912...)');
      hasErr = true;
    } else {
      setPhoneError('');
    }

    const hasAnyBankField = Boolean(bankBin || accountNumber.trim());
    if (hasAnyBankField && (!bankBin || !accountNumber.trim())) {
      setBankError('Chọn ngân hàng và nhập đủ số tài khoản để tạo VietQR');
      hasErr = true;
    } else {
      setBankError('');
    }

    if (hasErr) return;

    const selectedBank = VIETNAM_BANKS.find((b) => b.bin === bankBin);

    if (onSaveProfile) {
      onSaveProfile({
        name: name.trim(),
        pronoun: pronoun.trim() || 'em',
        role: role.trim() || 'Trưởng thôn',
        phone: phone.trim(),
        room: room.trim(),
        term: term.trim() || undefined,
        bank:
          selectedBank && accountNumber.trim()
            ? {
                bankBin: selectedBank.bin,
                bankShortName: selectedBank.shortName,
                accountNumber: accountNumber.replace(/\s+/g, ''),
                accountName: accountName.trim() || name.trim().toUpperCase(),
              }
            : undefined,
      });
    }
    setIsEditing(false);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        resetForm();
        onClose();
      }}
      title="Thông tin Trưởng thôn"
      subtitle="Đại diện quản lý khu tập thể & Tài khoản nhận phí"
      icon={<User className="w-4 h-4" />}
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* Profile Identity Card */}
        <div className="flex items-center gap-3.5 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl">
          <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm font-display shrink-0 shadow-2xs">
            {getInitials(profile.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 text-sm">
                {profile.name}
              </span>
              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100/70 border border-emerald-200 px-1.5 py-0.5 rounded">
                {profile.role}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Phòng {profile.room} · {profile.phone}
            </p>
          </div>
        </div>

        {isEditing ? (
          <form onSubmit={handleSave} className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField
                label="Họ và tên"
                required
                error={nameError}
                className="sm:col-span-2"
              >
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nhập họ và tên"
                  error={Boolean(nameError)}
                />
              </FormField>

              <FormField label="Xưng hô Zalo">
                <Select
                  value={pronoun}
                  onChange={(e) => setPronoun(e.target.value)}
                  options={PRONOUN_OPTIONS}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Chức danh">
                <Input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="VD: Trưởng thôn"
                />
              </FormField>

              <FormField label="Số phòng" required error={roomError}>
                <Input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="VD: 101"
                  error={Boolean(roomError)}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Số điện thoại" required error={phoneError}>
                <Input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="VD: 0912 888 999"
                  error={Boolean(phoneError)}
                />
              </FormField>

              <FormField label="Nhiệm kỳ" optional>
                <Input
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="VD: 2024 - 2026"
                />
              </FormField>
            </div>

            {/* Bank Info for VietQR */}
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Landmark className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tài khoản ngân hàng nhận phí (VietQR)</span>
              </div>

              <FormField label="Ngân hàng" error={bankError}>
                <Select
                  value={bankBin}
                  onChange={(e) => {
                    setBankBin(e.target.value);
                    setBankError('');
                  }}
                  options={[
                    { value: '', label: '— Không dùng mã VietQR —' },
                    ...VIETNAM_BANKS.map((b) => ({
                      value: b.bin,
                      label: `${b.shortName} — ${b.name}`,
                    })),
                  ]}
                />
              </FormField>

              {bankBin && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <FormField label="Số tài khoản">
                    <Input
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="VD: 0912888999"
                    />
                  </FormField>
                  <FormField label="Tên chủ tài khoản">
                    <Input
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      placeholder="VD: NGUYEN VAN HUNG"
                    />
                  </FormField>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={resetForm}>
                Hủy
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Lưu thay đổi
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="p-3 bg-white border border-slate-200/80 rounded-xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                  Chức danh & Xưng hô
                </span>
                <span className="font-semibold text-slate-800">
                  {profile.role} (xưng &ldquo;{profile.pronoun || 'em'}&rdquo;)
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Home className="w-3.5 h-3.5 text-slate-400" />
                  Căn hộ thường trú
                </span>
                <span className="font-semibold text-slate-800">
                  Phòng {profile.room}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  Liên hệ Zalo/SĐT
                </span>
                <span className="font-semibold text-slate-800">{profile.phone}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600 pt-1.5 border-t border-slate-100">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Landmark className="w-3.5 h-3.5 text-slate-400" />
                  Chuyển khoản VietQR
                </span>
                <span className="font-semibold text-slate-800 text-right">
                  {profile.bank
                    ? `${profile.bank.bankShortName} · ${profile.bank.accountNumber}`
                    : 'Chưa cấu hình'}
                </span>
              </div>
              {profile.term && (
                <div className="flex items-center justify-between text-slate-600 pt-1.5 border-t border-slate-100">
                  <span className="text-slate-400">Nhiệm kỳ</span>
                  <span className="text-slate-500">{profile.term}</span>
                </div>
              )}
            </div>

            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setIsEditing(true)}
            >
              Chỉnh sửa thông tin & VietQR
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
};
