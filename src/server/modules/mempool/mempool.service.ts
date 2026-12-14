import { Injectable } from '@nestjs/common';
import { FetchService } from '../fetch/fetch.service';
import { ConfigService } from '@nestjs/config';

export type MempoolTx = {
  txid: string;
  fee: number;
  weight: number;
  vin: {
    txid: string;
    vout: number;
    prevout?: {
      value: number;
      scriptpubkey_type?: string;
      scriptpubkey_address?: string;
    };
  }[];
  vout: {
    value: number;
    scriptpubkey_type?: string;
    scriptpubkey_address?: string;
  }[];
  status?: { confirmed: boolean; block_height?: number; block_time?: number };
};

@Injectable()
export class MempoolService {
  private confirmedAt = new Map<string, number>();
  private tip: { at: number; height: number } | null = null;
  constructor(
    private fetchService: FetchService,
    private config: ConfigService
  ) {}

  async getAddressTransactions(address: string): Promise<
    {
      txid: string;
      vin: { txid: string; prevout: { scriptpubkey_address: string } }[];
      vout: { scriptpubkey_address: string }[];
    }[]
  > {
    const response = await this.fetchService.fetchWithProxy(
      this.config.get('urls.mempool') + `/api/address/${address}/txs`
    );
    return (await response.json()) as any;
  }

  async getTransactionHex(transactionId: string): Promise<string> {
    const response = await this.fetchService.fetchWithProxy(
      this.config.get('urls.mempool') + `/api/tx/${transactionId}/hex`
    );
    return (await response.text()) as string;
  }

  /** fee and weight of a transaction, as the mempool explorer sees it. */
  async getTransaction(transactionId: string): Promise<{
    fee: number;
    weight: number;
    status?: { confirmed: boolean };
  } | null> {
    const response = await this.fetchService.fetchWithProxy(
      this.config.get('urls.mempool') + `/api/tx/${transactionId}`
    );
    if (!response.ok) return null;
    return (await response.json()) as any;
  }

  /** The explorer's whole view of a transaction (inputs with prevouts). */
  async getTransactionJson(transactionId: string): Promise<MempoolTx | null> {
    const response = await this.fetchService.fetchWithProxy(
      this.config.get('urls.mempool') + `/api/tx/${transactionId}`
    );
    if (!response.ok) return null;
    return (await response.json()) as any;
  }

  async getOutspend(
    transactionId: string,
    vout: number
  ): Promise<{ spent: boolean; txid?: string; vin?: number } | null> {
    const response = await this.fetchService.fetchWithProxy(
      this.config.get('urls.mempool') +
        `/api/tx/${transactionId}/outspend/${vout}`
    );
    if (!response.ok) return null;
    return (await response.json()) as any;
  }

  private async tipHeight(): Promise<number | null> {
    if (this.tip && Date.now() - this.tip.at < 30 * 1000)
      return this.tip.height;
    const response = await this.fetchService.fetchWithProxy(
      this.config.get('urls.mempool') + '/api/blocks/tip/height'
    );
    if (!response.ok) return null;
    const height = Number(await response.text());
    if (!Number.isFinite(height)) return null;
    this.tip = { at: Date.now(), height };
    return height;
  }

  /**
   * Confirmations of transactions as the explorer sees them. LND never
   * marks a splice confirmed when the wallet has no output in it, so the
   * wallet keeps it at 0 confirmations for good. Block heights are cached;
   * transactions still unconfirmed are asked again each time.
   */
  async confirmations(
    transactionIds: string[]
  ): Promise<Map<string, { height: number; confirmations: number }>> {
    const result = new Map<string, { height: number; confirmations: number }>();
    if (!transactionIds.length) return result;
    let tip: number | null = null;
    try {
      tip = await this.tipHeight();
    } catch {
      return result;
    }
    if (!tip) return result;
    await Promise.all(
      [...new Set(transactionIds)].map(async id => {
        let height = this.confirmedAt.get(id);
        if (!height) {
          try {
            const response = await this.fetchService.fetchWithProxy(
              this.config.get('urls.mempool') + `/api/tx/${id}/status`
            );
            if (!response.ok) return;
            const status = (await response.json()) as any;
            if (!status?.confirmed || !status.block_height) return;
            height = Number(status.block_height);
            this.confirmedAt.set(id, height);
          } catch {
            return;
          }
        }
        result.set(id, {
          height,
          confirmations: Math.max(1, tip - height + 1),
        });
      })
    );
    return result;
  }

  async broadcastTransaction(transactionHex: string): Promise<string> {
    const response = await this.fetchService.fetchWithProxy(
      this.config.get('urls.mempool') + `/api/tx`,
      {
        method: 'POST',
        body: transactionHex,
        headers: { 'Content-Type': 'text/plain' },
      }
    );
    return (await response.text()) as string;
  }
}
