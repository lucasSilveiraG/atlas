import 'fake-indexeddb/auto';
import { beforeEach } from 'vitest';
import { resetDatabase } from '../src/database/db';
import { invalidateSearch } from '../src/services/searchService';

let n = 0;
beforeEach(async () => {
  // Cada teste usa um banco novo e isolado ("instalação limpa").
  resetDatabase(`atlas-test-${Date.now()}-${n++}`);
  invalidateSearch();
});
