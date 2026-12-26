import type { PartialMessages } from '../../index';
import { common } from './common';
import { login } from './login';
import { nav } from './nav';
import { home } from './home';
import { wallet } from './wallet';
import { channels } from './channels';
import { openChannel } from './openChannel';
import { coinControl } from './coinControl';
import { chain } from './chain';
import { settings } from './settings';
import { splice } from './splice';
import { offers } from './offers';
import { splicings } from './splicings';
import { automation } from './automation';
import { live } from './live';
import { change } from './change';
import { htlcs } from './htlcs';

export const es: PartialMessages = {
  common,
  login,
  nav,
  home,
  wallet,
  channels,
  openChannel,
  coinControl,
  chain,
  settings,
  splice,
  offers,
  splicings,
  automation,
  live,
  change,
  htlcs,
};
