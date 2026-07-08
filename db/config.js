import { cachedRead } from './_client.js';

/**
 * @typedef {{
 *   type?: string,
 *   name: string,
 *   shortName: string,
 *   channelId: string,
 *   rulesText: string,
 * }} TournamentConfig
 */

/**
 * @returns {Promise<TournamentConfig|null>}
 */
export async function readTournamentConfig() {
  return cachedRead('config', 'tournament/config');
}

/**
 * @returns {Promise<Record<string, string[]>>}
 */
export async function readFlavor() {
  return (await cachedRead('flavor', 'flavor')) || {};
}
