import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useGetPendingChainTransactionsQuery } from '@/graphql/queries/__generated__/getPendingChainTransactions.generated';
import { useGetUtxosQuery } from '@/graphql/queries/__generated__/getUtxos.generated';
import { cn } from '@/lib/utils';

/**
 * Ties each pending transaction to the wallet coins it creates: both get
 * the same round number, and hovering or clicking one lights up the other.
 */
type Links = {
  active: string | null;
  pinned: string | null;
  hover: (txid: string | null) => void;
  toggle: (txid: string) => void;
};

const ChainLinksContext = createContext<Links>({
  active: null,
  pinned: null,
  hover: () => undefined,
  toggle: () => undefined,
});

export const ChainLinksProvider = ({ children }: { children: ReactNode }) => {
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const toggle = useCallback(
    (txid: string) => setPinned(p => (p === txid ? null : txid)),
    []
  );
  return (
    <ChainLinksContext.Provider
      value={{ active: hovered || pinned, pinned, hover: setHovered, toggle }}
    >
      {children}
    </ChainLinksContext.Provider>
  );
};

export const useChainLinks = () => useContext(ChainLinksContext);

/**
 * The number of each pending transaction (1, 2, … in the order of the
 * pending list) and, for each, the UTXO rows (#) it created.
 */
export const usePendingNumbers = () => {
  const { data } = useGetPendingChainTransactionsQuery({
    fetchPolicy: 'cache-first',
  });
  const { data: utxoData } = useGetUtxosQuery({ fetchPolicy: 'cache-first' });
  return useMemo(() => {
    const numbers = new Map<string, number>();
    (data?.getPendingChainTransactions || []).forEach((tx, i) =>
      numbers.set(tx.id, i + 1)
    );
    const utxoRows = new Map<string, number[]>();
    (utxoData?.getUtxos || []).forEach((u, i) => {
      if (!numbers.has(u.transaction_id)) return;
      const rows = utxoRows.get(u.transaction_id) || [];
      rows.push(i + 1);
      utxoRows.set(u.transaction_id, rows);
    });
    return { numbers, utxoRows };
  }, [data, utxoData]);
};

/** The round number badge; marks its row active for the row highlight. */
export const LinkBadge = ({
  txid,
  n,
  tip,
}: {
  txid: string;
  n: number;
  tip: string;
}) => {
  const { active, pinned, hover, toggle } = useChainLinks();
  const on = active === txid;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-link-active={on ? 'true' : undefined}
          aria-pressed={pinned === txid}
          onMouseEnter={() => hover(txid)}
          onMouseLeave={() => hover(null)}
          onClick={() => toggle(txid)}
          className={cn(
            'inline-flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums transition-colors',
            on
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-primary/50 text-primary hover:bg-primary/15'
          )}
        >
          {n}
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{tip}</TooltipContent>
    </Tooltip>
  );
};

/** Rows holding an active badge are lit up (CSS :has, no table changes). */
export const linkedRowsClass =
  '[&_tr:has([data-link-active=true])]:bg-primary/10 [&_tr]:transition-colors';
