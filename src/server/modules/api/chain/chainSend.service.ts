import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { randomUUID } from 'crypto';
import {
  AuthenticatedLnd,
  broadcastChainTransaction,
  getChainFeeRate,
  getChainTransactions,
  getLockedUtxos,
  getUtxos,
  lockUtxo,
  signPsbt,
  unlockUtxo,
} from 'lightning';
import { Psbt, Transaction } from 'bitcoinjs-lib';
import { NodeService } from '../../node/node.service';
import { to } from '../../node/lnd/lnd.helpers';
import { toWithError } from '../../../utils/async';
import { WalletUtxo, asOutpoint } from '../coinControl/coinControl.helpers';
import { WalletSettingsService } from '../walletSettings/walletSettings.service';
import {
  ChangeType,
  addressScript,
  addressType,
  outputVbytes,
  sameNetwork,
} from '../walletSettings/walletSettings.helpers';
import {
  SendPlan,
  planSend,
  planSendAll,
  rateFromEstimate,
  spendableCoins,
  spentByPending,
  withoutSpent,
} from './chainSend.helpers';
import {
  ChainSendEstimate,
  ChainSendInput,
  ChainSendProposal,
} from './chain.types';

const SESSION_TTL_MS = 5 * 60 * 1000;

type Utxo = WalletUtxo & { output_script: string; address?: string };
type Lock = { id: string; transaction_id: string; transaction_vout: number };

type Session = {
  accountId: string;
  lnd: AuthenticatedLnd;
  psbt: string;
  locks: Lock[];
  summary: ChainSendProposal;
  timer: NodeJS.Timeout;
};

@Injectable()
export class ChainSendService implements OnModuleDestroy {
  private sessions = new Map<string, Session>();

  constructor(
    private nodeService: NodeService,
    private walletSettings: WalletSettingsService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  async onModuleDestroy() {
    for (const id of [...this.sessions.keys()]) {
      await this.release(id).catch(() => undefined);
    }
  }

  /** What LND keeps in the wallet for fee-bumping anchor channel closes. */
  private requiredReserve(lnd: AuthenticatedLnd): Promise<number> {
    return new Promise(resolve => {
      const wallet = (lnd as any)?.wallet;
      if (!wallet?.requiredReserve) return resolve(0);
      wallet.requiredReserve(
        { additional_public_channels: 0 },
        (err: any, res: any) =>
          resolve(err ? 0 : Number(res?.required_reserve || 0))
      );
    });
  }

  /** The wallet's coins, without those leased or spent by pending txs. */
  async coins(lnd: AuthenticatedLnd): Promise<Utxo[]> {
    const [{ utxos }, [txs], [locked]] = await Promise.all([
      to<{ utxos: Utxo[] }>(getUtxos({ lnd })),
      toWithError(getChainTransactions({ lnd }) as Promise<any>),
      toWithError(getLockedUtxos({ lnd }) as Promise<any>),
    ]);
    const hidden = spentByPending((txs as any)?.transactions || []);
    for (const l of (locked as any)?.utxos || []) {
      hidden.add(`${l.transaction_id}:${l.transaction_vout}`);
    }
    return withoutSpent(utxos, hidden);
  }

  /**
   * The send the input describes, worked out the way prepare signs it:
   * coins, fee and change. Nothing is leased and no address is made.
   */
  private async plan(accountId: string, input: ChainSendInput) {
    const lnd = this.nodeService.getAuthenticatedLnd(accountId);
    const address = (input.address || '').trim();
    const destScript = addressScript(address);
    const destType = addressType(address);

    const utxos = await this.coins(lnd);
    const reference = utxos.find(u => !!u.address)?.address;
    if (reference && !sameNetwork(reference, address)) {
      throw new Error('The address is for another network');
    }

    let rate = input.fee_rate;
    if (!rate) {
      const target = input.target_confirmations || 6;
      const { tokens_per_vbyte } = await to<{ tokens_per_vbyte: number }>(
        getChainFeeRate({ lnd, confirmation_target: target })
      );
      rate = rateFromEstimate(tokens_per_vbyte);
    }

    const changeType: ChangeType = await this.walletSettings.changeType(
      accountId,
      input.change_type
    );
    const reserve = await this.requiredReserve(lnd);
    const byOutpoint = new Map(utxos.map(u => [asOutpoint(u), u]));
    const chosen = (input.outpoints || []).map(o => {
      const coin = byOutpoint.get(asOutpoint(o));
      if (!coin) {
        throw new Error(`UTXO ${asOutpoint(o)} is not available in the wallet`);
      }
      return coin;
    });
    if (new Set(chosen.map(asOutpoint)).size !== chosen.length) {
      throw new Error('The same UTXO was selected more than once');
    }

    let plan: SendPlan;
    if (input.send_all) {
      const coins = chosen.length ? chosen : spendableCoins(utxos);
      const spent = new Set(coins.map(asOutpoint));
      const others = utxos
        .filter(u => !spent.has(asOutpoint(u)))
        .reduce((s, u) => s + u.tokens, 0);
      plan = planSendAll({
        coins,
        feeRate: rate,
        destVbytes: outputVbytes(destType),
        changeVbytes: outputVbytes(changeType),
        reserve,
        others,
      });
    } else {
      plan = planSend({
        utxos,
        coins: chosen,
        amount: Number(input.tokens),
        feeRate: rate,
        destVbytes: outputVbytes(destType),
        changeVbytes: outputVbytes(changeType),
        reserve,
      });
    }
    return {
      lnd,
      address,
      destScript,
      destType,
      rate,
      changeType,
      reserve,
      plan,
    };
  }

  /** What prepare would pay, for the form: fee, size, change. */
  async estimate(
    accountId: string,
    input: ChainSendInput
  ): Promise<ChainSendEstimate> {
    const { plan, rate, changeType, reserve } = await this.plan(
      accountId,
      input
    );
    return {
      amount: plan.amount,
      fee: plan.fee,
      vsize: plan.vsize,
      fee_rate: plan.fee_rate,
      requested_fee_rate: rate,
      inputs: plan.inputs.length,
      change: plan.change,
      change_type: plan.change ? changeType : undefined,
      reserve,
    };
  }

  async prepare(
    accountId: string,
    input: ChainSendInput
  ): Promise<ChainSendProposal> {
    const {
      lnd,
      address,
      destScript,
      destType,
      rate,
      changeType,
      reserve,
      plan,
    } = await this.plan(accountId, input);

    const locks: Lock[] = [];
    try {
      for (const coin of plan.inputs) {
        const { id } = await to<{ id: string }>(
          lockUtxo({
            lnd,
            transaction_id: coin.transaction_id,
            transaction_vout: coin.transaction_vout,
          })
        );
        locks.push({
          id,
          transaction_id: coin.transaction_id,
          transaction_vout: coin.transaction_vout,
        });
      }

      const change = plan.change
        ? await this.walletSettings.newAddress(lnd, changeType)
        : undefined;

      const packet = new Psbt();
      for (const coin of plan.inputs as Utxo[]) {
        packet.addInput({
          hash: coin.transaction_id,
          index: coin.transaction_vout,
          // Replaceable, so the send can be sped up with RBF later.
          sequence: 0xfffffffd,
          witnessUtxo: {
            script: Buffer.from(coin.output_script, 'hex'),
            value: coin.tokens,
          },
        });
      }
      const outputs = [{ script: destScript, value: plan.amount }];
      if (change) {
        outputs.push({
          script: addressScript(change.address),
          value: plan.change,
        });
      }
      // Random order, so the change is not always in the same place.
      if (outputs.length === 2 && Math.random() < 0.5) outputs.reverse();
      outputs.forEach(o => packet.addOutput(o));

      const id = randomUUID();
      const expires = new Date(Date.now() + SESSION_TTL_MS);
      const summary: ChainSendProposal = {
        id,
        address,
        address_type: destType || 'unknown',
        amount: plan.amount,
        send_all: !!input.send_all,
        inputs: plan.inputs.map(i => ({
          transaction_id: i.transaction_id,
          transaction_vout: i.transaction_vout,
          tokens: i.tokens,
        })),
        input_total: plan.input_total,
        fee: plan.fee,
        vsize: plan.vsize,
        fee_rate: plan.fee_rate,
        requested_fee_rate: rate,
        change: plan.change,
        change_address: change?.address,
        change_type: change?.type,
        reserve,
        expires_at: expires.toISOString(),
      };
      const timer = setTimeout(() => {
        this.release(id).catch(() => undefined);
      }, SESSION_TTL_MS);
      timer.unref?.();
      this.sessions.set(id, {
        accountId,
        lnd,
        psbt: packet.toHex(),
        locks,
        summary,
        timer,
      });
      this.logger.info('On-chain send prepared', {
        inputs: summary.inputs.length,
        fee_rate: summary.fee_rate,
        change_type: summary.change_type,
      });
      return summary;
    } catch (error) {
      for (const lock of locks) {
        await toWithError(unlockUtxo({ lnd, ...lock }));
      }
      throw error;
    }
  }

  /** Signs exactly the reviewed transaction and broadcasts it. */
  async confirm(
    accountId: string,
    id: string,
    dryRun = false
  ): Promise<{
    transaction_id: string;
    broadcast: boolean;
    transaction?: string;
  }> {
    const session = this.sessions.get(id);
    if (!session || session.accountId !== accountId) {
      throw new Error('Send not found or expired: review it again');
    }
    const { lnd } = session;
    let spent = false;
    try {
      const signed = await to<{ psbt: string; transaction: string }>(
        signPsbt({ lnd, psbt: session.psbt })
      );
      const tx = Transaction.fromHex(signed.transaction);
      this.checkSigned(tx, session);
      const txid = tx.getId();
      if (dryRun) {
        return {
          transaction_id: txid,
          broadcast: false,
          transaction: signed.transaction,
        };
      }
      await to(
        broadcastChainTransaction({ lnd, transaction: signed.transaction })
      );
      spent = true;
      this.logger.info('On-chain send broadcast', { transaction_id: txid });
      return { transaction_id: txid, broadcast: true };
    } finally {
      await this.release(id, !spent);
    }
  }

  /** The signed transaction must pay exactly what was shown. */
  private checkSigned(tx: Transaction, session: Session) {
    const { summary } = session;
    const want = [
      { script: addressScript(summary.address), value: summary.amount },
      ...(summary.change_address
        ? [
            {
              script: addressScript(summary.change_address),
              value: summary.change,
            },
          ]
        : []),
    ];
    const outs = tx.outs.map(o => ({
      script: Buffer.from(o.script),
      value: Number(o.value),
    }));
    const same =
      outs.length === want.length &&
      want.every(w =>
        outs.some(o => o.value === w.value && o.script.equals(w.script))
      );
    if (!same)
      throw new Error('The signed transaction differs from the one shown');
  }

  async cancel(accountId: string, id: string): Promise<boolean> {
    const session = this.sessions.get(id);
    if (!session || session.accountId !== accountId) return false;
    await this.release(id);
    return true;
  }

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
