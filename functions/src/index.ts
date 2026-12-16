import { setGlobalOptions } from 'firebase-functions/v2/options';

setGlobalOptions({ region: 'asia-southeast1', maxInstances: 10 });

export { communityApi } from './community-api';
export { fundApi } from './fund-api';
export { groupApi } from './group-api';
export { householdApi } from './household-api';
export { publicApi } from './public-api';
export { publicMeta } from './public-meta';
export { purgeExpiredGroups } from './purge-expired';
