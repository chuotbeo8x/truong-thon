/** Query keys. Everything of one group starts with ['g', groupId], so one call refreshes it all. */
export const keys = {
  me: ['me'] as const,
  groups: ['groups'] as const,
  /** Under 'groups', so a change to the list of groups refreshes it too. */
  deletedGroups: ['groups', 'deleted'] as const,
  leadershipInvite: (token: string) => ['leadership', token] as const,
  helperInvite: (token: string) => ['invite', token] as const,
  group: (groupId: string) => ['g', groupId] as const,
  helpers: (groupId: string) => ['g', groupId, 'helpers'] as const,
  leadershipOffer: (groupId: string) => ['g', groupId, 'leadership'] as const,
  households: (groupId: string) => ['g', groupId, 'households'] as const,
  collections: (groupId: string) => ['g', groupId, 'collections'] as const,
  collection: (groupId: string, collectionId: string) => ['g', groupId, 'collection', collectionId] as const,
  expenses: (groupId: string) => ['g', groupId, 'expenses'] as const,
  meterTemplates: (groupId: string) => ['g', groupId, 'meterTemplates'] as const,
  notices: (groupId: string) => ['g', groupId, 'notices'] as const,
  notice: (groupId: string, noticeId: string) => ['g', groupId, 'notice', noticeId] as const,
  publicPage: (slug: string) => ['public', slug] as const,
  publicHouses: (slug: string) => ['public', slug, 'houses'] as const,
  publicCollection: (slug: string, collectionId: string) => ['public', slug, 'collection', collectionId] as const,
};
