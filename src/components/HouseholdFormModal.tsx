import React, { useState, useEffect } from 'react';
import { Home, Trash2 } from 'lucide-react';
import { Household } from '../types';
import { isValidVietnamesePhone } from '../utils/format';
import { Modal, FormField, Input, Textarea, Toggle, Button } from './ui';

interface HouseholdFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingHousehold: Household | null;
  existingRooms: string[];
  isClosed?: boolean;
  onSave: (data: {
    room: string;
    residentName: string;
    phone?: string;
    active: boolean;
    exemptFixedFees: boolean;
    waterPrevious: number;
    note?: string;
  }) => void;
  onDelete?: (householdId: string) => void;
}

export const HouseholdFormModal: React.FC<HouseholdFormModalProps> = ({
  isOpen,
  onClose,
  editingHousehold,
  existingRooms,
  isClosed = false,
  onSave,
  onDelete,
}) => {
  const [room, setRoom] = useState('');
  const [residentName, setResidentName] = useState('');
  const [phone, setPhone] = useState('');
  const [waterPrevious, setWaterPrevious] = useState('0');
  const [active, setActive] = useState(true);
  const [exemptFixedFees, setExemptFixedFees] = useState(false);
  const [note, setNote] = useState('');

  const [roomError, setRoomError] = useState('');
  const [nameError, setNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [waterError, setWaterError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingHousehold) {
      setRoom(editingHousehold.room);
      setResidentName(editingHousehold.residentName);
      setPhone(editingHousehold.phone ?? '');
      setWaterPrevious(String(editingHousehold.waterPrevious));
      setActive(editingHousehold.active);
      setExemptFixedFees(Boolean(editingHousehold.exemptFixedFees));
      setNote(editingHousehold.note ?? '');
    } else {
      setRoom('');
      setResidentName('');
      setPhone('');
      setWaterPrevious('0');
      setActive(true);
      setExemptFixedFees(false);
      setNote('');
    }
    setRoomError('');
    setNameError('');
    setPhoneError('');
    setWaterError('');
  }, [isOpen, editingHousehold]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isClosed) return;

    const cleanRoom = room.trim();
    const cleanName = residentName.trim();
    const cleanPhone = phone.trim();
    const prevWaterNum = Number(waterPrevious.trim() || '0');

    let hasErr = false;

    if (!cleanRoom) {
      setRoomError('Vui lòng nhập số phòng / số nhà');
      hasErr = true;
    } else {
      const normalizedOtherRooms = existingRooms
        .filter(
          (r) =>
            !editingHousehold ||
            r.trim().toLowerCase() !== editingHousehold.room.trim().toLowerCase()
        )
        .map((r) => r.trim().toLowerCase());
      if (normalizedOtherRooms.includes(cleanRoom.toLowerCase())) {
        setRoomError(`Phòng "${cleanRoom}" đã tồn tại trong sổ`);
        hasErr = true;
      } else {
        setRoomError('');
      }
    }

    if (active && !cleanName) {
      setNameError('Vui lòng nhập tên chủ hộ');
      hasErr = true;
    } else {
      setNameError('');
    }

    if (cleanPhone && !isValidVietnamesePhone(cleanPhone)) {
      setPhoneError('Số điện thoại không đúng định dạng VN (10 số)');
      hasErr = true;
    } else {
      setPhoneError('');
    }

    if (!Number.isInteger(prevWaterNum) || prevWaterNum < 0) {
      setWaterError('Chỉ số nước đầu kỳ phải là số nguyên >= 0');
      hasErr = true;
    } else {
      setWaterError('');
    }

    if (hasErr) return;

    onSave({
      room: cleanRoom,
      residentName: cleanName || 'Phòng trống',
      phone: cleanPhone || undefined,
      active,
      exemptFixedFees,
      waterPrevious: prevWaterNum,
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingHousehold ? `Sửa hộ phòng ${editingHousehold.room}` : 'Thêm hộ dân mới'}
      subtitle="Quản lý danh sách hộ gia đình trong sổ bộ"
      icon={<Home className="w-4 h-4" />}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Số phòng / Số nhà" required error={roomError}>
            <Input
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="VD: 204"
              error={Boolean(roomError)}
              disabled={isClosed}
            />
          </FormField>

          <FormField label="Tên chủ hộ" required={active} error={nameError}>
            <Input
              value={residentName}
              onChange={(e) => setResidentName(e.target.value)}
              placeholder="VD: Chị Hương"
              error={Boolean(nameError)}
              disabled={isClosed}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Số điện thoại Zalo" optional error={phoneError}>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="VD: 0912 345 678"
              error={Boolean(phoneError)}
              disabled={isClosed}
            />
          </FormField>

          <FormField
            label="Số nước đầu kỳ (m³)"
            required
            error={waterError}
            helperText={
              editingHousehold?.waterRecorded
                ? 'Thay đổi sẽ tính lại tiêu thụ nước kỳ này'
                : 'Mốc đồng hồ trước kỳ thu'
            }
          >
            <Input
              type="number"
              min={0}
              value={waterPrevious}
              onChange={(e) => setWaterPrevious(e.target.value)}
              addonRight="m³"
              error={Boolean(waterError)}
              disabled={isClosed}
            />
          </FormField>
        </div>

        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-3">
          <Toggle
            checked={active}
            onChange={setActive}
            disabled={isClosed}
            label="Đang có người sinh hoạt"
            subtitle="Tắt nếu là phòng trống / đang sửa chữa để không tính phí tháng"
          />
          <div className="pt-2 border-t border-slate-200/70">
            <Toggle
              checked={exemptFixedFees}
              onChange={setExemptFixedFees}
              disabled={isClosed || !active}
              label="Miễn phí cố định (rác, đèn chung)"
              subtitle="Chỉ tính tiền nước và các khoản phụ thu riêng (nếu có)"
            />
          </div>
        </div>

        <FormField label="Ghi chú" optional>
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Vị trí đồng hồ nước, lưu ý thu tiền..."
            disabled={isClosed}
          />
        </FormField>

        <div className="pt-2 flex items-center justify-between gap-2">
          {editingHousehold && onDelete && !isClosed ? (
            <Button
              variant="destructive-outline"
              size="sm"
              onClick={() => onDelete(editingHousehold.id)}
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            >
              Xóa hộ
            </Button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Hủy
            </Button>
            {!isClosed && (
              <Button variant="primary" size="sm" type="submit">
                {editingHousehold ? 'Lưu thay đổi' : 'Thêm vào sổ'}
              </Button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
};
