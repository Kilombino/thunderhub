import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { randomUUID } from 'crypto';
import {
  AuthenticatedLnd,
  broadcastChainTransaction,
  deleteChainTransaction,
  getChainTransactions,
  getUtxos,
  lockUtxo,
  signPsbt,
  unlockUtxo,
} from 'lightning';
import { Psbt, Transaction } from 'bitcoinjs-lib';
import { WalletSettingsService } from '../walletSettings/walletSettings.service';
import {
  addressScript,
  addressType,
  outputVbytes,
} from '../walletSettings/walletSettings.helpers';
import { NodeService } from '../../node/node.service';
import { MempoolService } from '../../mempool/mempool.service';
import { SpliceService } from '../splice/splice.service';
import { to } from '../../node/lnd/lnd.helpers';
import { toWithError } from '../../../utils/async';
import {
  kindFromLabel,
  minRbfRate,
  planCpfp,
  planRbf,
  rbfRefusal,
  readTx,
  roundRate,
  scriptFormat,
} from './feeBump.helpers';
import {
  FeeBumpProposal,
  FeeBumpResult,
  PendingChainTransaction,
} from './feeBump.types';

const SESSION_TTL_MS = 5 * 60 * 1000;
const RBF_SEQUENCE = 0xfffffffd;

type ChainTx = {
  id: string;
  created_at: string;
  description?: string;
  fee?: number;
  is_confirmed: boolean;
  is_outgoing: boolean;
  tokens: number;
  transaction?: string;
  inputs?: {
    is_local: boolean;
    transaction_id: string;
    transaction_vout: number;
  }[];
};

type Utxo = {
  transaction_id: string;
  transaction_vout: number;
  tokens: number;
  address_format?: string;
  output_script: string;
  address?: string;
};

type Lock = { id: string; transaction_id: string; transaction_vout: number };

type Session = {
  accountId: string;
  lnd: AuthenticatedLnd;
  psbt: string;
  method: 'rbf' | 'cpfp';
  parentId: string;
  label: string;
  locks: Lock[];
  timer: NodeJS.Timeout;
};

/** Output `vout` of a raw transaction: its script and value. */
const outputOf = (raw: string, vout: number) => {
  const out = Transaction.fromHex(raw).outs[vout];
  if (!out) throw new Error(`Output ${vout} not found`);
  return { script: Buffer.from(out.script), value: Number(out.value) };
};

@Injectable()
export class FeeBumpService implements OnModuleDestroy {
  private sessions = new Map<string, Session>();

  constructor(
    private nodeService: NodeService,
    private mempoolService: MempoolService,
    private spliceService: SpliceService,
    private walletSettings: WalletSettingsService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  async onModuleDestroy() {
    for (const id of [...this.sessions.keys()]) {
      await this.release(id).catch(() => undefined);
    }
  }

  private async load(accountId: string) {
    const lnd = this.nodeService.getAuthenticatedLnd(accountId);
    const { transactions } = await to<{ transactions: ChainTx[] }>(
      getChainTransactions({ lnd })
    );
    const { utxos } = await to<{ utxos: Utxo[] }>(getUtxos({ lnd }));
    const rawById = new Map(
      transactions
        .filter(t => !!t.transaction)
        .map(t => [t.id, t.transaction as string])
    );
    return { lnd, transactions, utxos, rawById };
  }

  /** Value and script of each input, from the wallet's own transactions. */
  private async prevouts(tx: Transaction, rawById: Map<string, string>) {
    const result: { script: Buffer; value: number }[] = [];
    for (const input of tx.ins) {
      const id = Buffer.from(input.hash).reverse().toString('hex');
      let raw = rawById.get(id);
      if (!raw) {
        const [hex] = await toWithError(
          this.mempoolService.getTransactionHex(id)
        );
        raw = hex || undefined;
      }
      if (!raw) return null;
      result.push(outputOf(raw, input.index));
    }
    return result;
  }

  /** The fee of a transaction: exact when the inputs are known. */
  private async feeOf(
    t: ChainTx,
    tx: Transaction,
    rawById: Map<string, string>
  ): Promise<number | null> {
    const allLocal = !!t.inputs?.length && t.inputs.every(i => i.is_local);
    if (allLocal) {
      const prev = await this.prevouts(tx, rawById);
      if (prev) {
        const ins = prev.reduce((s, p) => s + p.value, 0);
        const outs = tx.outs.reduce((s, o) => s + Number(o.value), 0);
        return ins - outs;
      }
    }
    const [info] = await toWithError(this.mempoolService.getTransaction(t.id));
    if (info && Number.isFinite(info.fee)) return info.fee;
    if (t.is_outgoing && t.fee) return t.fee;
    return null;
  }

  async listPending(accountId: string): Promise<PendingChainTransaction[]> {
    const { transactions, utxos, rawById } = await this.load(accountId);
    const unconfirmed = transactions.filter(t => !t.is_confirmed);
    // LND keeps splices without a wallet output at 0 confirmations even
    // after they confirm: drop what the explorer has in a block.
    const [confirmed] = await toWithError(
      this.mempoolService.confirmations(unconfirmed.map(t => t.id))
    );
    const pending = unconfirmed.filter(t => !confirmed?.has(t.id));
    const [splices] = pending.some(t => /^splice:/.test(t.description || ''))
      ? await toWithError(this.spliceService.spliceDetails(accountId))
      : [undefined];

    const list: PendingChainTransaction[] = [];
    for (const t of pending) {
      const read = readTx(t.transaction);
      const kind = kindFromLabel(t.description, t.is_outgoing);
      const own = utxos
        .filter(u => u.transaction_id === t.id)
        .sort((a, b) => b.tokens - a.tokens);
      const fee = read ? await this.feeOf(t, read.tx, rawById) : null;
      const refusal = rbfRefusal({
        kind,
        inputsAllLocal: !!t.inputs?.length && t.inputs.every(i => i.is_local),
        hasChange: own.length > 0,
        hasRaw: !!read,
      });
      list.push({
        id: t.id,
        created_at: t.created_at,
        label: t.description || undefined,
        kind,
        tokens: t.is_outgoing ? -Math.abs(t.tokens) : t.tokens,
        fee: fee ?? undefined,
        vsize: read?.vsize,
        fee_rate: fee != null && read ? roundRate(fee / read.vsize) : undefined,
        can_rbf: !refusal && fee != null,
        rbf_refusal: refusal || (fee == null ? 'unknown_fee' : undefined),
        min_rbf_rate:
          !refusal && fee != null && read
            ? minRbfRate(fee, read.vsize + 1)
            : undefined,
        can_cpfp: own.length > 0 && !!read,
        cpfp_vout: own[0]?.transaction_vout,
        cpfp_tokens: own[0]?.tokens,
        splice: splices?.get(t.id),
      });
    }
    return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async prepare(
    accountId: string,
    transactionId: string,
    method: 'rbf' | 'cpfp',
    rate: number,
    requestedChangeType?: string | null
  ): Promise<FeeBumpProposal> {
    const { lnd, transactions, utxos, rawById } = await this.load(accountId);
    const parent = transactions.find(t => t.id === transactionId);
    if (!parent) throw new Error('Transaction not found in the wallet');
    if (parent.is_confirmed) throw new Error('Transaction already confirmed');
    const read = readTx(parent.transaction);
    if (!read) throw new Error('Unable to read the raw transaction');
    const fee = await this.feeOf(parent, read.tx, rawById);
    const own = utxos
      .filter(u => u.transaction_id === transactionId)
      .sort((a, b) => b.tokens - a.tokens);
    const label = parent.description || '';

    if (method === 'rbf') {
      const kind = kindFromLabel(label, parent.is_outgoing);
      const refusal = rbfRefusal({
        kind,
        inputsAllLocal:
          !!parent.inputs?.length && parent.inputs.every(i => i.is_local),
        hasChange: own.length > 0,
        hasRaw: true,
      });
      if (refusal) throw new Error(`RBF not possible: ${refusal}`);
      if (fee == null) throw new Error('Unable to compute the current fee');
      const prev = await this.prevouts(read.tx, rawById);
      if (!prev) throw new Error('Unable to read the spent outputs');

      const change = own[0];
      const plan = planRbf({
        origFee: fee,
        origVsize: read.vsize,
        change: change.tokens,
        targetRate: rate,
      });

      const packet = new Psbt();
      packet.setVersion(read.tx.version);
      packet.setLocktime(read.tx.locktime);
      read.tx.ins.forEach((input, i) =>
        packet.addInput({
          hash: Buffer.from(input.hash),
          index: input.index,
          sequence: RBF_SEQUENCE,
          witnessUtxo: { script: prev[i].script, value: prev[i].value },
        })
      );
      read.tx.outs.forEach((out, vout) =>
        packet.addOutput({
          script: Buffer.from(out.script),
          value:
            vout === change.transaction_vout ? plan.change : Number(out.value),
        })
      );

      const id = this.store({
        accountId,
        lnd,
        psbt: packet.toHex(),
        method,
        parentId: transactionId,
        label: label ? `${label} (rbf)` : 'rbf',
        locks: [],
      });
      return {
        id,
        method,
        transaction_id: transactionId,
        requested_rate: rate,
        fee: plan.fee,
        vsize: plan.vsize,
        fee_rate: plan.fee_rate,
        original_fee: fee,
        original_rate: roundRate(fee / read.vsize),
        wallet_output: plan.change,
        // RBF keeps the same change output, only smaller.
        wallet_address: change.address,
        wallet_address_type: change.address
          ? addressType(change.address)
          : undefined,
      };
    }

    // CPFP: spend the largest wallet output of the parent to a new address.
    const input = own[0];
    if (!input) {
      throw new Error('This transaction has no output belonging to the wallet');
    }
    // A sender's fee is unknown when its inputs are not ours: count it as 0,
    // which overpays a little rather than falling short.
    const parentFee = fee ?? 0;
    const changeType = await this.walletSettings.changeType(
      accountId,
      requestedChangeType
    );
    const plan = planCpfp({
      parentVsize: read.vsize,
      parentFee,
      inputValue: input.tokens,
      inputFormat:
        input.address_format ||
        scriptFormat(Buffer.from(input.output_script, 'hex')),
      targetRate: rate,
      outputVbytes: outputVbytes(changeType),
    });

    const locks: Lock[] = [];
    try {
      const { id: lockId } = await to<{ id: string }>(
        lockUtxo({
          lnd,
          transaction_id: input.transaction_id,
          transaction_vout: input.transaction_vout,
        })
      );
      locks.push({
        id: lockId,
        transaction_id: input.transaction_id,
        transaction_vout: input.transaction_vout,
      });
      const { address } = await this.walletSettings.newAddress(lnd, changeType);
      const packet = new Psbt();
      packet.addInput({
        hash: input.transaction_id,
        index: input.transaction_vout,
        sequence: RBF_SEQUENCE,
        witnessUtxo: {
          script: Buffer.from(input.output_script, 'hex'),
          value: input.tokens,
        },
      });
      packet.addOutput({
        script: addressScript(address),
        value: plan.child_output,
      });
      const id = this.store({
        accountId,
        lnd,
        psbt: packet.toHex(),
        method,
        parentId: transactionId,
        label: `cpfp:${transactionId.slice(0, 16)}`,
        locks,
      });
      return {
        id,
        method,
        transaction_id: transactionId,
        requested_rate: rate,
        fee: plan.child_fee,
        vsize: plan.child_vsize,
        fee_rate: plan.child_rate,
        package_rate: plan.package_rate,
        original_fee: parentFee,
        original_rate: plan.parent_rate,
        wallet_output: plan.child_output,
        wallet_address: address,
        wallet_address_type: changeType,
      };
    } catch (error) {
      for (const lock of locks) {
        await toWithError(unlockUtxo({ lnd, ...lock }));
      }
      throw error;
    }
  }

  async confirm(
    accountId: string,
    id: string,
    dryRun = false
  ): Promise<FeeBumpResult> {
    const session = this.sessions.get(id);
    if (!session || session.accountId !== accountId) {
      throw new Error('Fee bump not found or expired: prepare it again');
    }
    const { lnd } = session;
    let spent = false;
    try {
      const signed = await to<{ psbt: string; transaction: string }>(
        signPsbt({ lnd, psbt: session.psbt })
      );
      const txid = Transaction.fromHex(signed.transaction).getId();

      if (dryRun) {
        return {
          transaction_id: txid,
          broadcast: false,
          transaction: signed.transaction,
        };
      }

      await to(
        broadcastChainTransaction({
          lnd,
          transaction: signed.transaction,
          description: session.label,
        })
      );
      spent = true;
      this.logger.info('Fee bump broadcast', {
        method: session.method,
        parent: session.parentId,
        transaction_id: txid,
      });

      if (session.method === 'rbf') {
        // The wallet would keep showing the replaced transaction as pending.
        const [, err] = await toWithError(
          deleteChainTransaction({ lnd, id: session.parentId })
        );
        if (err) {
          this.logger.warn('Unable to remove the replaced transaction', {
            transaction_id: session.parentId,
          });
        }
      }
      return { transaction_id: txid, broadcast: true };
    } finally {
      // A broadcast child spends its leased coin; anything else frees it.
      await this.release(id, !spent);
    }
  }

  async cancel(accountId: string, id: string): Promise<boolean> {
    const session = this.sessions.get(id);
    if (!session || session.accountId !== accountId) return false;
    await this.release(id);
    return true;
  }

  private store(s: Omit<Session, 'timer'>): string {
    const id = randomUUID();
    const timer = setTimeout(() => {
      this.release(id).catch(() => undefined);
    }, SESSION_TTL_MS);
    this.sessions.set(id, { ...s, timer });
    return id;
  }

  /** Forgets a session and, unless the coins were spent, frees its leases. */
  private async release(id: string, unlock = true) {
    const session = this.sessions.get(id);
    if (!session) return;
    this.sessions.delete(id);
    clearTimeout(session.timer);
    if (!unlock) return;
    for (const lock of session.locks) {
      await toWithError(unlockUtxo({ lnd: session.lnd, ...lock }));
    }
  }
}
