import React, { useState } from 'react';
import { User, Phone, Home, ShieldCheck, Check } from 'lucide-react';
import { VillageHeadProfile } from '../types';
import { Modal, FormField, Input, Button } from './ui';

interface ProfileModalProps {
  profile: VillageHeadProfile;
  isOpen: boolean;
  onClose: () => void;
  onSaveProfile?: (updated: VillageHeadProfile) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  isOpen,
  onClose,
  onSaveProfile,
}) => {
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [room, setRoom] = useState(profile.room);
  const [isEditing, setIsEditing] = useState(false);
  const [nameError, setNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');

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

    if (!phone.trim()) {
      setPhoneError('Vui lòng nhập số điện thoại');
      hasErr = true;
    } else {
      setPhoneError('');
    }

    if (hasErr) return;

    if (onSaveProfile) {
      onSaveProfile({
        ...profile,
        name: name.trim(),
        phone: phone.trim(),
        room: room.trim() || profile.room,
      });
    }
    setIsEditing(false);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Thông tin Trưởng thôn"
      subtitle="Đại diện quản lý khu tập thể"
      icon={<User className="w-4 h-4" />}
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* Profile Identity Card */}
        <div className="flex items-center gap-3.5 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl">
          <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm font-display shrink-0 shadow-2xs">
            {profile.name.charAt(0) + (profile.name.split(' ')[1]?.charAt(0) || '')}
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
            <FormField
              label="Họ và tên"
              required
              error={nameError}
              helperText="Tên hiển thị trên tin nhắn thông báo Zalo"
            >
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nhập họ và tên"
                error={Boolean(nameError)}
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Số phòng" required>
                <Input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="VD: 101"
                />
              </FormField>

              <FormField
                label="Số điện thoại"
                required
                error={phoneError}
              >
                <Input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="VD: 0912..."
                  error={Boolean(phoneError)}
                />
              </FormField>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsEditing(false)}
              >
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
                  Chức danh
                </span>
                <span className="font-semibold text-slate-800">{profile.role}</span>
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
              Chỉnh sửa thông tin
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
};
