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
    prevout?: { value: number; scriptpubkey_type?: string };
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
