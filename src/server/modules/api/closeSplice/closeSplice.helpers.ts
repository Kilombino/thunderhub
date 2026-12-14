/**
 * "Close and put it into another channel": a cooperative close to the
 * wallet, then a splice-in of exactly the close output into a chosen
 * channel. lnd 0.21.8-beta-blake2b.24.9 splices in only confirmed coins
 * (SpliceChannelRequest.outpoints: "Only confirmed P2WKH and P2TR coins"),
 * so the splice waits for the close to have one confirmation. No direct
 * path exists: the close's delivery address can not be a splice input
 * before the close is mined.
 *
 * decide() is the whole state machine, without I/O, so it can be tested.
 */

export type JobStatus =
  | 'closing'
  | 'ready'
  | 'waiting_target'
  | 'splicing'
  | 'spliced'
  | 'done'
  | 'failed'
  | 'cancelled';

export const ACTIVE: JobStatus[] = [
  'closing',
  'ready',
  'waiting_target',
  'splicing',
  'spliced',
];

/** Splice attempts before giving up (one a minute, so about a day). */
export const MAX_ATTEMPTS = 1440;
/** Confirmations the close output needs before LND will splice it in. */
export const MIN_CONFS = 1;

export type Job = {
  status: JobStatus;
  close_output?: string | null;
  splice_txid?: string | null;
  attempts: number;
};

export type Facts = {
  /** The wallet output of the closing transaction, if LND lists it. */
  closeOutput?: { outpoint: string; tokens: number; confirmations: number };
  target?: {
    can_splice: boolean;
    splice_status: string;
    pending_txid?: string | null;
    pending_state?: string | null;
    last_txid?: string | null;
    last_outcome?: string | null;
  } | null;
};

export type Decision = {
  status: JobStatus;
  detail: string;
  splice?: boolean;
  close_output?: string;
  splice_txid?: string;
};

export const decide = (job: Job, facts: Facts): Decision | null => {
  if (!ACTIVE.includes(job.status)) return null;
  const out = facts.closeOutput;

  if (job.status === 'spliced') {
    const t = facts.target;
    if (!t) return { status: 'failed', detail: 'target_closed' };
    if (t.pending_txid === job.splice_txid) {
      return { status: 'spliced', detail: t.pending_state || 'pending' };
    }
    if (t.last_txid === job.splice_txid) {
      if (t.last_outcome === 'locked')
        return { status: 'done', detail: 'locked' };
      // The splice died: the coin is free again, try once more.
      if (out) return { status: 'ready', detail: t.last_outcome || 'aborted' };
      return { status: 'failed', detail: t.last_outcome || 'aborted' };
    }
    // Neither pending nor last: a later splice locked on top of ours.
    return { status: 'done', detail: 'locked' };
  }

  // A splice that was asked for but not answered in time: the next
  // splice LND shows on the target is ours (only one runs at a time).
  if (job.status === 'splicing' && !job.splice_txid) {
    const t = facts.target;
    if (t?.pending_txid) {
      return {
        status: 'spliced',
        detail: t.pending_state || 'pending',
        splice_txid: t.pending_txid,
      };
    }
  }

  if (!out) {
    // Seen once and gone: something else spent it. Never chase other coins.
    if (job.close_output) return { status: 'failed', detail: 'coin_gone' };
    return { status: 'closing', detail: 'waiting_close_tx' };
  }
  if (out.confirmations < MIN_CONFS) {
    return {
      status: 'closing',
      detail: 'waiting_confirmation',
      close_output: out.outpoint,
    };
  }
  if (job.attempts >= MAX_ATTEMPTS) {
    return {
      status: 'failed',
      detail: 'too_many_attempts',
      close_output: out.outpoint,
    };
  }
  const t = facts.target;
  if (!t)
    return {
      status: 'failed',
      detail: 'target_closed',
      close_output: out.outpoint,
    };
  if (t.pending_txid) {
    return {
      status: 'waiting_target',
      detail: 'target_busy',
      close_output: out.outpoint,
    };
  }
  if (!t.can_splice) {
    return {
      status: 'waiting_target',
      detail: t.splice_status || 'not_ready',
      close_output: out.outpoint,
    };
  }
  return {
    status: 'ready',
    detail: 'splicing',
    splice: true,
    close_output: out.outpoint,
  };
};

/** What a cooperative close gives back: the opener pays the close fee. */
export const estimateCloseReturn = ({
  localBalance,
  commitFee,
  weOpened,
  feeRate,
  closeVsize = CLOSE_VSIZE,
}: {
  localBalance: number;
  commitFee: number;
  weOpened: boolean;
  feeRate: number;
  closeVsize?: number;
}): { amount: number; fee: number } => {
  if (!weOpened) return { amount: localBalance, fee: 0 };
  // The commitment fee the opener reserved comes back; the close fee goes.
  const fee = Math.ceil(feeRate * closeVsize);
  return { amount: Math.max(0, localBalance + commitFee - fee), fee };
};

/** A cooperative close of a 2-of-2 to two P2TR outputs: about 170 vB at most. */
export const CLOSE_VSIZE = 170;
