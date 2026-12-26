export const change = {
  typeChoice: 'Change to',
  label: 'Change',
  none: 'No change (everything goes out)',
  newAddress: 'new address of your wallet',
  type: {
    p2wpkh: 'P2WPKH (bc1q)',
    p2tr: 'P2TR (bc1p)',
    p2wsh: 'P2WSH',
    p2pkh: 'P2PKH (legacy)',
    p2sh: 'P2SH',
    unknown: 'unknown type',
  },
  settings: {
    title: 'On-chain change',
    description:
      'Address type for the change of every transaction ThunderHub builds: on-chain sends, coin control channel opens, CPFP and funds moved back to the wallet by a splice. Each confirmation shows the exact change address before anything is signed.',
    p2wpkhHelp: 'bc1q… addresses, the default.',
    p2trHelp: 'bc1p… addresses, what LND uses for its own change.',
    saved: 'Change type saved',
    lndNote:
      'Transactions that LND builds by itself keep LND\'s own choice (P2TR): "LND" mode channel opens (from 1 sat/vB), sweeps of closed channels and the swaps of Kiloswap. The change of a splice in is made by Lightning Fork (P2WPKH in this version).',
  },
  coins: {
    toggle: 'Choose coins (coin control)',
    help: 'Only the ticked coins are spent. With "Send all", all of them go, minus the fee. None ticked: ThunderHub picks confirmed coins, largest first.',
    selected: '{count} coins · {total} sats ticked',
    none: 'None ticked: chosen automatically',
    empty: 'No coins in the wallet.',
    unconfirmed: 'unconfirmed',
    confs: '{count} conf.',
    clear: 'Clear',
    spent: 'Coins spent',
  },
  send: {
    review: 'Review',
    reviewTitle: 'Check before sending',
    destination: 'Destination',
    amount: 'Amount',
    fee: 'Fee',
    feeHint: '{fee} sats · {rate} sat/vB',
    feeDetail: '{fee} sats · {rate} sat/vB · {vsize} vB',
    inputs: 'Coins spent',
    inputsDetail: '{count} · {total} sats',
    reserve:
      'The wallet keeps {reserve} sats for fee-bumping anchor channel closes.',
    expires: 'This review holds the coins for 5 minutes.',
    confirm: 'Sign and send',
    sent: 'Sent: {txid}',
    lowRate: 'Below 1 sat/vB some nodes and pools may not take it.',
  },
  splice: {
    changeByNode:
      'Change: a new address of your wallet that Lightning Fork makes when signing ({type}). It is shown below once signed.',
    changeByNodeUnknownType:
      'Change: a new address of your wallet that Lightning Fork makes when signing (P2WPKH, bc1q, in this version; it cannot be chosen yet). It is shown below once signed.',
    destinationWallet: 'Funds moved out go to',
    destinationClose: 'This channel only pays out to its close address',
    walletOutputs: 'Back to your wallet',
  },
  bump: {
    walletOutput: 'Back to your wallet',
    rbfKeeps: 'RBF keeps the same change output, smaller.',
  },
};
