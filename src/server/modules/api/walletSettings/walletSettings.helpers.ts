import { address as btcAddress } from 'bitcoinjs-lib';

/**
 * The address types ThunderHub can send the wallet's change to. P2WPKH
 * (bc1q…) is the default; P2TR (bc1p…) is what LND picks by itself.
 */
export const CHANGE_TYPES = ['p2wpkh', 'p2tr'] as const;
export type ChangeType = (typeof CHANGE_TYPES)[number];
export const DEFAULT_CHANGE_TYPE: ChangeType = 'p2wpkh';

export type WalletSettingsData = { change_type: ChangeType };

export const isChangeType = (value: unknown): value is ChangeType =>
  CHANGE_TYPES.includes(value as ChangeType);

/** Settings read from the database, with defaults for anything missing. */
export const parseWalletSettings = (
  raw: string | null | undefined
): WalletSettingsData => {
  let data: any = {};
  try {
    data = JSON.parse(raw || '{}') || {};
  } catch {
    data = {};
  }
  return {
    change_type: isChangeType(data.change_type)
      ? data.change_type
      : DEFAULT_CHANGE_TYPE,
  };
};

/**
 * The change type of one operation: the one asked for, if valid, else the
 * Settings one. An invalid request is refused rather than ignored.
 */
export const resolveChangeType = (
  requested: string | null | undefined,
  setting: ChangeType
): ChangeType => {
  if (requested == null || requested === '') return setting;
  if (!isChangeType(requested)) {
    throw new Error('The change type must be p2wpkh or p2tr');
  }
  return requested;
};

/** walletrpc.AddressType for NextAddr. */
export const walletKitAddressType = (type: ChangeType) =>
  type === 'p2tr' ? 'TAPROOT_PUBKEY' : 'WITNESS_PUBKEY_HASH';

/** Size of an output paying to an address of each type, in vbytes. */
const OUTPUT_VBYTES: Record<string, number> = {
  p2wpkh: 31,
  p2tr: 43,
  p2wsh: 43,
  p2pkh: 34,
  p2sh: 32,
};

export const outputVbytes = (type?: string | null): number =>
  (type && OUTPUT_VBYTES[type]) || 43;

/**
 * The type of an output script: p2wpkh, p2wsh, p2tr, p2pkh, p2sh, or
 * undefined for anything else.
 */
export const scriptType = (script: Buffer): string | undefined => {
  if (script.length === 22 && script[0] === 0x00 && script[1] === 0x14) {
    return 'p2wpkh';
  }
  if (script.length === 34 && script[0] === 0x00 && script[1] === 0x20) {
    return 'p2wsh';
  }
  if (script.length === 34 && script[0] === 0x51 && script[1] === 0x20) {
    return 'p2tr';
  }
  if (
    script.length === 25 &&
    script[0] === 0x76 &&
    script[1] === 0xa9 &&
    script[2] === 0x14 &&
    script[23] === 0x88 &&
    script[24] === 0xac
  ) {
    return 'p2pkh';
  }
  if (
    script.length === 23 &&
    script[0] === 0xa9 &&
    script[1] === 0x14 &&
    script[22] === 0x87
  ) {
    return 'p2sh';
  }
  return undefined;
};

const BASE58_VERSIONS: Record<number, 'p2pkh' | 'p2sh'> = {
  0x00: 'p2pkh', // mainnet
  0x05: 'p2sh',
  0x6f: 'p2pkh', // testnet, signet, regtest
  0xc4: 'p2sh',
};

/**
 * The output script of an address of any network (BLAKE2b Bitcoin uses
 * Bitcoin's prefixes): segwit from its bech32 data, legacy from base58.
 * Throws on anything else.
 */
export const addressScript = (addr: string): Buffer => {
  const text = addr.trim();
  try {
    const { version, data } = btcAddress.fromBech32(text);
    if (version === 0 && data.length !== 20 && data.length !== 32) {
      throw new Error('bad v0 program');
    }
    if (version > 16 || data.length < 2 || data.length > 40) {
      throw new Error('bad witness program');
    }
    return Buffer.concat([
      Buffer.from([version === 0 ? 0x00 : 0x50 + version, data.length]),
      Buffer.from(data),
    ]);
  } catch {
    // not bech32: try base58 below
  }
  try {
    const { version, hash } = btcAddress.fromBase58Check(text);
    const kind = BASE58_VERSIONS[version];
    if (kind === 'p2pkh') {
      return Buffer.concat([
        Buffer.from([0x76, 0xa9, 0x14]),
        Buffer.from(hash),
        Buffer.from([0x88, 0xac]),
      ]);
    }
    if (kind === 'p2sh') {
      return Buffer.concat([
        Buffer.from([0xa9, 0x14]),
        Buffer.from(hash),
        Buffer.from([0x87]),
      ]);
    }
  } catch {
    // fall through
  }
  throw new Error(`Invalid address: ${text}`);
};

/** The type of an address, as scriptType names it. */
export const addressType = (addr: string): string | undefined => {
  try {
    return scriptType(addressScript(addr));
  } catch {
    return undefined;
  }
};

/**
 * Which network an address is for: the bech32 prefix (bc, tb, bcrt), or
 * main/test for base58 ones. Undefined when it can not be read.
 */
export const addressNetwork = (addr: string): string | undefined => {
  const text = addr.trim();
  try {
    return btcAddress.fromBech32(text).prefix.toLowerCase();
  } catch {
    // base58 below
  }
  try {
    const { version } = btcAddress.fromBase58Check(text);
    if (version === 0x00 || version === 0x05) return 'main';
    if (version === 0x6f || version === 0xc4) return 'test';
  } catch {
    // unknown
  }
  return undefined;
};

/**
 * Whether two addresses are for the same network. Two bech32 addresses
 * must share their prefix; a base58 one only says main or test (testnet,
 * signet and regtest share their versions).
 */
export const sameNetwork = (a: string, b: string): boolean => {
  const na = addressNetwork(a);
  const nb = addressNetwork(b);
  if (!na || !nb) return false;
  const base58 = (n: string) => n === 'main' || n === 'test';
  if (!base58(na) && !base58(nb)) return na === nb;
  const group = (n: string) => (n === 'bc' || n === 'main' ? 'main' : 'test');
  return group(na) === group(nb);
};
