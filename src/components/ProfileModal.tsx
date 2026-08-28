import React, { useState } from 'react';
import { X, User, Phone, Home, ShieldCheck, Check } from 'lucide-react';
import { VillageHeadProfile } from '../types';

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
  const [savedToast, setSavedToast] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSaveProfile) {
      onSaveProfile({
        ...profile,
        name: name.trim() || profile.name,
        phone: phone.trim() || profile.phone,
        room: room.trim() || profile.room,
      });
    }
    setIsEditing(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xl relative">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-base text-slate-900 leading-tight">
                Thông tin Trưởng thôn
              </h3>
              <p className="text-xs text-slate-500">
                Đại diện quản lý khu tập thể
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Card */}
        <div className="mt-4">
          <div className="flex items-center gap-3.5 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl">
            <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-base font-display shrink-0 shadow-2xs">
              {profile.name.charAt(0) + (profile.name.split(' ')[1]?.charAt(0) || '')}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-900 text-base">
                  {profile.name}
                </span>
                <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                  {profile.role}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Phòng {profile.room} · {profile.phone}
              </p>
            </div>
          </div>

          {isEditing ? (
            <form onSubmit={handleSave} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  Họ và tên
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/20 text-slate-900 font-medium"
                  placeholder="Nhập họ tên"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Số phòng
                  </label>
                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/20 text-slate-900 font-medium"
                    placeholder="VD: 101"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Số điện thoại
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/20 text-slate-900 font-medium"
                    placeholder="VD: 0912..."
                    required
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex-1 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-3.5 space-y-2.5">
              <div className="p-3 bg-white border border-slate-200/80 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                    Chức danh
                  </span>
                  <span className="font-medium text-slate-800">{profile.role}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <Home className="w-3.5 h-3.5 text-slate-400" />
                    Căn hộ thường trú
                  </span>
                  <span className="font-medium text-slate-800">Phòng {profile.room}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    Liên hệ Zalo/SĐT
                  </span>
                  <span className="font-medium text-slate-800">{profile.phone}</span>
                </div>
                {profile.term && (
                  <div className="flex items-center justify-between text-slate-600 pt-1 border-t border-slate-100">
                    <span className="text-slate-400">Nhiệm kỳ</span>
                    <span className="text-slate-500">{profile.term}</span>
                  </div>
                )}
              </div>

              {savedToast && (
                <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 text-center flex items-center justify-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>Đã cập nhật thông tin thành công</span>
                </div>
              )}

              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="w-full py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
                >
                  Chỉnh sửa thông tin
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
