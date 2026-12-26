import { useGetNodeBalancesQuery } from '@/graphql/queries/__generated__/getNodeBalances.generated';

const initialState = {
  onchain: { confirmed: '0', pending: '0', closing: '0' },
  lightning: {
    confirmed: '0',
    active: '0',
    commit: '0',
    pending: '0',
    inbound: '0',
    inbound_active: '0',
    htlc_count: 0,
    htlc_tokens: '0',
  },
};

export const useNodeBalances = () => {
  // Polled too: HTLCs come and go without any event the listener sees.
  const { data, loading, error } = useGetNodeBalancesQuery({
    pollInterval: 60 * 1000,
  });

  if (!data?.getNodeBalances || loading || error) {
    return initialState;
  }

  return data.getNodeBalances;
};
