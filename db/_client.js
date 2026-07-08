import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { getCached, getSubkey, setCached, getGeneration } from '../utils/cache.js';

initializeApp({
  credential: applicationDefault(),
  databaseURL: process.env.FIREBASE_DB_URL,
});

export const db = getDatabase();

export async function cachedRead(cacheKey, refPath) {
  const hit = getCached(cacheKey);
  if (hit !== undefined) return hit;
  const gen = getGeneration(cacheKey);
  const snapshot = await db.ref(refPath).once('value');
  const val = snapshot.val();
  setCached(cacheKey, val, gen);
  return val;
}

export { getSubkey, setCached, getCached, getGeneration };
