import { readFileSync } from 'fs';

/**
 * Optional names for peers that announce no alias (private wallets), from a
 * JSON file named by PEER_LABELS_FILE:
 *
 *   { "kilowallet": ["02ab…", …], "names": { "03cd…": "Ana" } }
 *
 * Pubkeys listed under "kilowallet" read "Kilowallet <first 16>". The file is
 * read again at most every 10 minutes; without it nothing changes.
 */
type Labels = { kilowallet: Set<string>; names: Map<string, string> };

const RELOAD_MS = 10 * 60 * 1000;
let cache: { at: number; labels: Labels } | null = null;

const load = (): Labels => {
  const labels: Labels = { kilowallet: new Set(), names: new Map() };
  const file = process.env.PEER_LABELS_FILE;
  if (!file) return labels;
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    for (const k of Array.isArray(raw?.kilowallet) ? raw.kilowallet : []) {
      if (/^0[23][0-9a-f]{64}$/i.test(k))
        labels.kilowallet.add(k.toLowerCase());
    }
    for (const [k, v] of Object.entries(raw?.names || {})) {
      if (typeof v === 'string' && v.trim())
        labels.names.set(k.toLowerCase(), v.trim());
    }
  } catch {
    // missing or invalid file: no labels
  }
  return labels;
};

export const peerLabels = (): Labels => {
  if (!cache || Date.now() - cache.at > RELOAD_MS) {
    cache = { at: Date.now(), labels: load() };
  }
  return cache.labels;
};

/** kind: alias (announced), name (from the file), kilowallet or private. */
export const describePeer = (
  pubkey: string,
  alias?: string | null
): { label: string; kind: 'alias' | 'name' | 'kilowallet' | 'private' } => {
  const key = (pubkey || '').toLowerCase();
  const short = key.slice(0, 16);
  const labels = peerLabels();
  const name = labels.names.get(key);
  if (alias) return { label: alias, kind: 'alias' };
  if (name) return { label: name, kind: 'name' };
  if (labels.kilowallet.has(key)) {
    return { label: `Kilowallet ${short}`, kind: 'kilowallet' };
  }
  return { label: short, kind: 'private' };
};
