/** Who may do what, from the spec's table "Ai dùng, được làm gì". The database checks the same rules. */
export type Role = 'leader' | 'helper';

export type Action =
  | 'group.edit'
  | 'group.transfer'
  | 'group.delete'
  | 'household.create'
  | 'household.update'
  | 'household.delete'
  | 'household.viewContact'
  | 'collection.create'
  | 'collection.delete'
  | 'collection.lock'
  | 'collection.unlock'
  | 'meter.template'
  | 'meter.read'
  | 'notice.create'
  | 'notice.edit'
  | 'notice.delete'
  | 'payment.record'
  | 'expense.record'
  | 'expense.edit'
  | 'expense.delete'
  | 'helper.invite'
  | 'helper.remove'
  | 'export.excel'
  | 'poll.create'
  | 'poll.manage'
  | 'poll.delete'
  | 'duty.manage'
  | 'duty.delete'
  | 'family.record'
  | 'family.delete';

const HELPER_ACTIONS: ReadonlySet<Action> = new Set<Action>([
  'household.create',
  'household.update',
  'household.viewContact',
  'collection.create',
  'collection.lock',
  'meter.read',
  'notice.create',
  'notice.edit',
  'payment.record',
  'expense.record',
  'expense.edit',
  'poll.create',
  'poll.manage',
  'duty.manage',
  'family.record',
]);

export function can(role: Role | null, action: Action): boolean {
  if (role === 'leader') return true;
  if (role === 'helper') return HELPER_ACTIONS.has(action);
  return false;
}
