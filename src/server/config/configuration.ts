import crypto from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  getDefaultKeyPath,
  resolveEncryptionKey,
} from '../utils/encryption/key-file';

type SSOConfig = {
  serverUrl: string;
  certPath: string;
  macaroonPath: string;
  dangerousNoSSOAuth: boolean;
  nodeType: string;
};

type Throttler = {
  ttl: number;
  limit: number;
};

type Urls = {
  mempool: string;
  blockstream: string;
  ticker: string;
  tickerLegacy: string;
  tickerFallback: string;
  fees: string;
  blockHeight: string;
  boltz: string;
  github: string;
};

type Headers = {
  'apollographql-client-name': string;
  'apollographql-client-version': string;
};

export type YamlEnvs = {
  YML_ENV_1: string;
  YML_ENV_2: string;
  YML_ENV_3: string;
  YML_ENV_4: string;
};

type SubscriptionsConfig = {
  disableAll: boolean;
  disableInvoices: boolean;
  disablePayments: boolean;
  disableForwards: boolean;
  disableChannels: boolean;
  disableChain: boolean;
  disableBackups: boolean;
};

export type ClientConfig = {
  basePath: string;
  apiUrl: string;
  mempoolUrl: string;
  defaultTheme: string;
  defaultCurrency: string;
  fetchPrices: boolean;
  fetchFees: boolean;
  disableLinks: boolean;
  noVersionCheck: boolean;
  logoutUrl: string;
  disable2FA: boolean;
  npmVersion: string;
  dbEnabled: boolean;
};

type SqliteConfig = {
  type: 'sqlite';
  path?: string;
};

type PostgresConfig = {
  type: 'postgres';
  url?: string;
};

type DatabaseConfig =
  | (SqliteConfig & { encryptionKey?: string })
  | (PostgresConfig & { encryptionKey?: string })
  | undefined;

type ConfigType = {
  basePath: string;
  isProduction: boolean;
  useHttps: boolean;
  logJson: boolean;
  playground: boolean;
  logLevel: string;
  jwtSecret: string;
  cookiePath: string;
  accountConfigPath: string;
  torProxy: string;
  sso: SSOConfig;
  throttler: Throttler;
  urls: Urls;
  yamlEnvs: YamlEnvs;
  masterPasswordOverride: string;
  disable2FA: boolean;
  headers: Headers;
  subscriptions: SubscriptionsConfig;
  clientConfig: ClientConfig;
  database?: DatabaseConfig;
};

const VALID_NODE_TYPES = ['lnd', 'litd'];

const getValidNodeType = (value: string | undefined): string =>
  value && VALID_NODE_TYPES.includes(value) ? value : 'lnd';

const getPackageVersion = (): string => {
  if (process.env.npm_package_version) {
    return process.env.npm_package_version;
  }

  try {
    const packageJson = JSON.parse(
      readFileSync(join(process.cwd(), 'package.json'), 'utf8')
    ) as { version?: string };

    return packageJson.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
};

const getDatabaseConfig = (): DatabaseConfig => {
  const dbType = process.env.DB_TYPE;
  if (!dbType) return undefined;

  const sqlitePath = process.env.DB_SQLITE_PATH;

  // Without an explicit key, generate one and keep it next to the database
  // (or at DB_ENCRYPTION_KEY_PATH) so node credentials are always encrypted.
  const { key, generated, warning } = resolveEncryptionKey({
    envKey: process.env.DB_ENCRYPTION_KEY,
    keyPath:
      process.env.DB_ENCRYPTION_KEY_PATH ||
      (dbType === 'sqlite' ? getDefaultKeyPath(sqlitePath) : undefined),
  });

  if (warning) console.warn(warning);
  if (generated) console.log('Generated a new database encryption key.');

  if (dbType === 'postgres') {
    return {
      type: 'postgres' as const,
      url: process.env.DB_POSTGRES_URL,
      encryptionKey: key,
    };
  }

  return {
    type: 'sqlite' as const,
    path: sqlitePath,
    encryptionKey: key,
  };
};

export default (): ConfigType => {
  const isProduction = process.env.NODE_ENV === 'production';

  const jwtSecret = isProduction
    ? crypto.randomBytes(64).toString('hex')
    : '123456789';

  console.log(
    `Getting ${isProduction ? 'production' : 'development'} env variables.`
  );

  const mempool = process.env.MEMPOOL_URL || 'https://mempool.kilombino.com';

  const urls: Urls = {
    mempool,
    blockstream: 'https://mempool.kilombino.com',
    fees: `${mempool}/api/v1/fees/recommended`,
    blockHeight: `${mempool}/api/blocks/tip/height`,
    // XBT fork: the price of BTC on the BLAKE2b chain, from NonKYC's XBT/USDT (renamed from
    // BTCB2/USDT on 1 Dec 2026, same market; the old symbol is kept in case they revert), with
    // Neoxa's BTCB2/USDC only as a fallback (Neoxa is winding down). blockchain.info prices
    // the SHA-256 chain, which is a different coin. NonKYC refuses Tor exits.
    ticker: 'https://api.nonkyc.io/api/v2/ticker/XBT_USDT',
    tickerLegacy: 'https://api.nonkyc.io/api/v2/ticker/BTCB2_USDT',
    tickerFallback: 'https://neoxa.exchange/api/exchange/ticker/BTCB2_USDC',
    github: 'https://api.github.com/repos/apotdevin/thunderhub/releases/latest',
    boltz: 'https://api.boltz.exchange',
  };

  const npmVersion = getPackageVersion();

  const headers = {
    'apollographql-client-name': 'thunderhub',
    'apollographql-client-version': npmVersion,
  };

  const sso = {
    serverUrl: process.env.SSO_SERVER_URL || '',
    certPath: process.env.SSO_CERT_PATH || '',
    macaroonPath: process.env.SSO_MACAROON_PATH || '',
    dangerousNoSSOAuth: process.env.DANGEROUS_NO_SSO_AUTH === 'true',
    nodeType: getValidNodeType(process.env.SSO_NODE_TYPE),
  };

  const throttler = {
    ttl: Number(process.env.THROTTLE_TTL) || 10,
    limit: Number(process.env.THROTTLE_LIMIT) || 10,
  };

  const yamlEnvs = {
    YML_ENV_1: process.env.YML_ENV_1 || '',
    YML_ENV_2: process.env.YML_ENV_2 || '',
    YML_ENV_3: process.env.YML_ENV_3 || '',
    YML_ENV_4: process.env.YML_ENV_4 || '',
  };

  const subscriptions = {
    disableAll: process.env.DISABLE_ALL_SUBS === 'true',
    disableInvoices: process.env.DISABLE_INVOICE_SUB === 'true',
    disablePayments: process.env.DISABLE_PAYMENT_SUB === 'true',
    disableForwards: process.env.DISABLE_FORWARD_SUB === 'true',
    disableChannels: process.env.DISABLE_CHANNEL_SUB === 'true',
    disableChain: process.env.DISABLE_CHAIN_SUB === 'true',
    disableBackups: process.env.DISABLE_BACKUP_SUB === 'true',
  };

  const basePath = process.env.BASE_PATH || '';

  const clientConfig: ClientConfig = {
    basePath,
    apiUrl: `${basePath}/graphql`,
    mempoolUrl: mempool,
    defaultTheme: process.env.THEME || 'dark',
    defaultCurrency: process.env.CURRENCY || 'sat',
    fetchPrices: process.env.FETCH_PRICES !== 'false',
    fetchFees: process.env.FETCH_FEES !== 'false',
    disableLinks: process.env.DISABLE_LINKS === 'true',
    noVersionCheck: process.env.NO_VERSION_CHECK === 'true',
    logoutUrl: process.env.LOGOUT_URL || '',
    disable2FA: process.env.DISABLE_TWOFA === 'true',
    npmVersion,
    dbEnabled: !!process.env.DB_TYPE,
  };

  const config: ConfigType = {
    logJson: process.env.LOG_JSON === 'true',
    masterPasswordOverride: process.env.MASTER_PASSWORD_OVERRIDE || '',
    disable2FA: process.env.DISABLE_TWOFA === 'true',
    basePath,
    playground: !isProduction,
    logLevel: process.env.LOG_LEVEL,
    cookiePath: process.env.COOKIE_PATH || '',
    accountConfigPath: process.env.ACCOUNT_CONFIG_PATH || '',
    torProxy: process.env.TOR_PROXY_SERVER || '',
    isProduction,
    useHttps: process.env.USE_HTTPS === 'true',
    headers,
    throttler,
    sso,
    urls,
    jwtSecret,
    yamlEnvs,
    subscriptions,
    clientConfig,
    database: getDatabaseConfig(),
  };

  if (!isProduction) {
    console.log(config);
  }

  return config;
};
