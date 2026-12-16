import { HouseholdForm } from '@/features/households/household-form';
import { HouseholdNoticeGate } from '@/features/privacy/household-notice-gate';

export default function NewHouseholdScreen() {
  return (
    <HouseholdNoticeGate>
      <HouseholdForm household={null} />
    </HouseholdNoticeGate>
  );
}
