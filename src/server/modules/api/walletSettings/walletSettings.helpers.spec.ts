import {
  DEFAULT_CHANGE_TYPE,
  addressNetwork,
  addressScript,
  addressType,
  outputVbytes,
  parseWalletSettings,
  resolveChangeType,
  sameNetwork,
  scriptType,
  walletKitAddressType,
} from './walletSettings.helpers';

// BIP 173 / BIP 350 test vectors and well-known example addresses.
const P2WPKH = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const P2WSH = 'bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3';
const P2TR = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0';
const P2PKH = '1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2';
const P2SH = '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy';
const REGTEST = 'bcrt1qw508d6qejxtdg4y5r3zarvary0c5xw7kygt080';
const TESTNET = 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx';

describe('wallet settings', () => {
  it('defaults to P2WPKH change', () => {
    expect(DEFAULT_CHANGE_TYPE).toBe('p2wpkh');
    expect(parseWalletSettings(null)).toEqual({ change_type: 'p2wpkh' });
    expect(parseWalletSettings('not json')).toEqual({ change_type: 'p2wpkh' });
    expect(parseWalletSettings('{"change_type":"p2pkh"}')).toEqual({
      change_type: 'p2wpkh',
    });
    expect(parseWalletSettings('{"change_type":"p2tr"}')).toEqual({
      change_type: 'p2tr',
    });
  });

  it('asks NextAddr for the matching wallet address type', () => {
    expect(walletKitAddressType('p2wpkh')).toBe('WITNESS_PUBKEY_HASH');
    expect(walletKitAddressType('p2tr')).toBe('TAPROOT_PUBKEY');
  });
});

describe('addresses', () => {
  it('builds the output script of every address type', () => {
    expect(addressScript(P2WPKH).toString('hex')).toBe(
      '0014751e76e8199196d454941c45d1b3a323f1433bd6'
    );
    expect(addressScript(P2TR).toString('hex')).toBe(
      '512079be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'
    );
    expect(addressType(P2WPKH)).toBe('p2wpkh');
    expect(addressType(P2WSH)).toBe('p2wsh');
    expect(addressType(P2TR)).toBe('p2tr');
    expect(addressType(P2PKH)).toBe('p2pkh');
    expect(addressType(P2SH)).toBe('p2sh');
    expect(addressType(REGTEST)).toBe('p2wpkh');
    expect(addressType('nonsense')).toBeUndefined();
    expect(() => addressScript('nonsense')).toThrow('Invalid address');
  });

  it('knows the size of each output', () => {
    expect(outputVbytes('p2wpkh')).toBe(31);
    expect(outputVbytes('p2tr')).toBe(43);
    expect(outputVbytes('p2wsh')).toBe(43);
    expect(outputVbytes('p2pkh')).toBe(34);
    expect(outputVbytes('p2sh')).toBe(32);
    expect(outputVbytes(undefined)).toBe(43);
    expect(scriptType(Buffer.from('6a', 'hex'))).toBeUndefined();
  });

  it('tells networks apart', () => {
    expect(addressNetwork(P2WPKH)).toBe('bc');
    expect(addressNetwork(REGTEST)).toBe('bcrt');
    expect(addressNetwork(P2PKH)).toBe('main');
    expect(sameNetwork(P2WPKH, P2TR)).toBe(true);
    expect(sameNetwork(P2WPKH, P2PKH)).toBe(true);
    expect(sameNetwork(P2WPKH, REGTEST)).toBe(false);
    expect(sameNetwork(TESTNET, REGTEST)).toBe(false);
    expect(sameNetwork(REGTEST, REGTEST)).toBe(true);
    expect(sameNetwork(P2PKH, REGTEST)).toBe(false);
    expect(sameNetwork('nonsense', P2WPKH)).toBe(false);
  });
});

describe('change type of one operation', () => {
  it('takes the one asked for, else the Settings one', () => {
    expect(resolveChangeType(undefined, 'p2wpkh')).toBe('p2wpkh');
    expect(resolveChangeType('', 'p2tr')).toBe('p2tr');
    expect(resolveChangeType('p2tr', 'p2wpkh')).toBe('p2tr');
    expect(resolveChangeType('p2wpkh', 'p2tr')).toBe('p2wpkh');
    expect(() => resolveChangeType('p2pkh', 'p2wpkh')).toThrow(
      'p2wpkh or p2tr'
    );
  });
});
