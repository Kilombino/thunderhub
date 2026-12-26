export const defaultHiddenColumns = [
  'channelPrivateLogo',
  'channelOpenerLogo',
  'channel_age',
  'channel_age_duplicate',
  'past_states',
  'local_balance',
  'remote_balance',
  'balancePercentText',
  'pending_total_amount',
  'pending_total_tokens',
  'pending_incoming_amount',
  'pending_incoming_tokens',
  'pending_outgoing_amount',
  'pending_outgoing_tokens',
  'time_offline',
  'percentOnlineText',
  'time_online',
  'sent',
  'received',
  'activityPercentText',
  'myBase',
  'partnerBase',
  'myMaxHtlc',
  'myMinHtlc',
  'partnerMaxHtlc',
  'partnerMinHtlc',
  'inflightLocal',
  'inflightRemote',
  'announces517',
  'proportionalBars',
  'activityBars',
];

// Columns added after users could already save their column choice. They
// start hidden for everyone: a saved list that predates them gets them added
// once, and from then on the user's own choice is kept.
export const optInColumns = ['inflightLocal', 'inflightRemote', 'announces517'];

export const withOptInColumns = (
  hidden: string[],
  introduced: string[] | null
): { hidden: string[]; introduced: string[] } => {
  const seen = Array.isArray(introduced) ? introduced : [];
  const missing = optInColumns.filter(c => !seen.includes(c));
  if (!missing.length) return { hidden, introduced: seen };
  return {
    hidden: [...hidden, ...missing.filter(c => !hidden.includes(c))],
    introduced: [...seen, ...missing],
  };
};
