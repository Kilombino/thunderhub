// In-flight cap (BOLT 2 max_htlc_value_in_flight_msat): the most a side can
// have in pending HTLCs on the channel at once. LND sets it to 99 % of the
// capacity at open; after a splice it can stay at the old opening value until
// a splice-raised cap is applied on a later reconnection.

// Below this share of the capacity the cap is flagged. LND's normal cap is
// 99 % of the capacity, so the threshold must stay under it.
export const INFLIGHT_CAP_WARN_RATIO = 0.98;

// Peers that set no cap (Core Lightning sends 2^64-1 msat) report more than
// all the bitcoin there will ever be (21M BTC in msat).
const NO_LIMIT_MTOKENS = 21e6 * 1e8 * 1e3;

export const isInflightCapUnlimited = (mtokens?: string | null): boolean => {
  if (mtokens == null || mtokens === '') return false;
  const value = Number(mtokens);
  return Number.isFinite(value) && value >= NO_LIMIT_MTOKENS;
};

export const mtokensToSats = (mtokens?: string | null): number | null => {
  if (mtokens == null || mtokens === '') return null;
  const value = Number(mtokens);
  if (!Number.isFinite(value)) return null;
  return Math.floor(value / 1000);
};

// True when the cap is clearly below the channel size (still the pre-splice
// value, or a peer that chose a low cap). A cap at or above the capacity
// (for example after a splice-out) is fine.
export const isInflightCapLow = (
  mtokens: string | null | undefined,
  capacity: number
): boolean => {
  if (mtokens == null || mtokens === '' || !(capacity > 0)) return false;
  const value = Number(mtokens);
  if (!Number.isFinite(value)) return false;
  return value < capacity * 1000 * INFLIGHT_CAP_WARN_RATIO;
};
