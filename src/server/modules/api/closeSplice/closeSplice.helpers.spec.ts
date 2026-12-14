import { decide, estimateCloseReturn, Job } from './closeSplice.helpers';

const job = (over: Partial<Job> = {}): Job => ({
  status: 'closing',
  attempts: 0,
  ...over,
});
const out = (confirmations: number) => ({
  outpoint: `${'aa'.repeat(32)}:1`,
  tokens: 174_638_355,
  confirmations,
});
const ok = { can_splice: true, splice_status: 'ok' };

describe('close and splice job', () => {
  it('waits for the close transaction and its confirmation', () => {
    expect(decide(job(), {})).toMatchObject({
      status: 'closing',
      detail: 'waiting_close_tx',
    });
    expect(decide(job(), { closeOutput: out(0), target: ok })).toMatchObject({
      status: 'closing',
      detail: 'waiting_confirmation',
      close_output: out(0).outpoint,
    });
  });

  it('splices once confirmed and the target can splice', () => {
    expect(decide(job(), { closeOutput: out(1), target: ok })).toMatchObject({
      status: 'ready',
      splice: true,
    });
  });

  it('waits, with the reason, while the target can not splice', () => {
    const d = decide(job({ status: 'ready' }), {
      closeOutput: out(3),
      target: { can_splice: false, splice_status: 'peer_offline' },
    });
    expect(d).toMatchObject({
      status: 'waiting_target',
      detail: 'peer_offline',
    });
    expect(d?.splice).toBeFalsy();
    expect(
      decide(job({ status: 'ready' }), {
        closeOutput: out(3),
        target: { ...ok, pending_txid: 'x' },
      })
    ).toMatchObject({ status: 'waiting_target', detail: 'target_busy' });
  });

  it('fails without chasing other coins when the close output is gone', () => {
    expect(
      decide(job({ status: 'waiting_target', close_output: 'x:1' }), {
        target: ok,
      })
    ).toMatchObject({ status: 'failed', detail: 'coin_gone' });
  });

  it('fails when the target channel closed', () => {
    expect(decide(job(), { closeOutput: out(2), target: null })).toMatchObject({
      status: 'failed',
      detail: 'target_closed',
    });
  });

  it('follows the splice until it locks, or retries if it died', () => {
    const spliced = job({ status: 'spliced', splice_txid: 'tx' });
    expect(
      decide(spliced, {
        target: { ...ok, pending_txid: 'tx', pending_state: 'confirmed' },
      })
    ).toMatchObject({ status: 'spliced', detail: 'confirmed' });
    expect(
      decide(spliced, {
        target: { ...ok, last_txid: 'tx', last_outcome: 'locked' },
      })
    ).toMatchObject({ status: 'done' });
    expect(
      decide(spliced, {
        closeOutput: out(5),
        target: { ...ok, last_txid: 'tx', last_outcome: 'aborted' },
      })
    ).toMatchObject({ status: 'ready' });
  });

  it('leaves finished jobs alone', () => {
    for (const status of ['done', 'failed', 'cancelled'] as const) {
      expect(
        decide(job({ status }), { closeOutput: out(9), target: ok })
      ).toBeNull();
    }
  });

  it('gives up after too many attempts', () => {
    expect(
      decide(job({ status: 'waiting_target', attempts: 99999 }), {
        closeOutput: out(9),
        target: ok,
      })
    ).toMatchObject({ status: 'failed', detail: 'too_many_attempts' });
  });

  it('estimates what the close returns', () => {
    expect(
      estimateCloseReturn({
        localBalance: 1000,
        commitFee: 300,
        weOpened: false,
        feeRate: 2,
      })
    ).toEqual({ amount: 1000, fee: 0 });
    expect(
      estimateCloseReturn({
        localBalance: 1000,
        commitFee: 300,
        weOpened: true,
        feeRate: 2,
      })
    ).toEqual({ amount: 960, fee: 340 });
  });

  it('adopts the pending splice when the answer timed out', () => {
    expect(
      decide(job({ status: 'splicing' }), {
        target: { ...ok, pending_txid: 'tx2', pending_state: 'broadcast' },
      })
    ).toMatchObject({ status: 'spliced', splice_txid: 'tx2' });
  });
});
