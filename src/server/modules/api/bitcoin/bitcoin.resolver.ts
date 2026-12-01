import { Query, Resolver } from '@nestjs/graphql';
import { FetchService } from '../../fetch/fetch.service';
import { Inject } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { BitcoinFee } from './bitcoin.types';
import { ConfigService } from '@nestjs/config';

@Resolver()
export class BitcoinResolver {
  constructor(
    private configService: ConfigService,
    private fetchService: FetchService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  @Query(() => String)
  async getBitcoinPrice() {
    try {
      // NonKYC quotes against USDT, Neoxa against USDC, both taken as USD. The client
      // expects blockchain.info's shape.
      let last = NaN;
      for (const key of ['urls.ticker', 'urls.tickerLegacy']) {
        try {
          const response = await this.fetchService.fetchWithProxy(
            this.configService.get(key)
          );
          const json = (await response.json()) as any;
          last = parseFloat(json?.last_price);
        } catch (error: any) {
          this.logger.warn(`NonKYC ticker failed (${key})`, { error });
        }
        if (last > 0 && isFinite(last)) break;
      }
      if (!(last > 0) || !isFinite(last)) {
        const response = await this.fetchService.fetchWithProxy(
          this.configService.get('urls.tickerFallback')
        );
        const json = (await response.json()) as any;
        last = json?.ticker?.lastPrice;
      }
      if (typeof last !== 'number' || !(last > 0)) {
        throw new Error('No BTCB2 price in the ticker');
      }
      return JSON.stringify({ USD: { last, symbol: '$' } });
    } catch (error: any) {
      this.logger.error('Error getting bitcoin price', { error });
      throw new Error('Problem getting Bitcoin price.');
    }
  }

  @Query(() => BitcoinFee)
  async getBitcoinFees() {
    try {
      const response = await this.fetchService.fetchWithProxy(
        this.configService.get('urls.fees')
      );
      const json = (await response.json()) as any;

      if (json) {
        const { fastestFee, halfHourFee, hourFee, minimumFee } = json;
        return {
          fast: fastestFee,
          halfHour: halfHourFee,
          hour: hourFee,
          minimum: minimumFee,
        };
      }
      throw new Error('Problem getting Bitcoin fees.');
    } catch (error: any) {
      this.logger.error('Error getting bitcoin fees', { error });
      throw new Error('Problem getting Bitcoin fees.');
    }
  }
}
