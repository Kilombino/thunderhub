export const chain = {
  title: 'Chain',
  tabs: {
    utxos: 'UTXOs',
    transactions: 'Transactions',
  },
  utxos: {
    empty: 'No UTXOs found',
    columns: {
      sats: 'Sats',
      confirmations: 'Confirmations',
      since: 'Since',
      address: 'Address',
      format: 'Format',
    },
    card: {
      address: 'Address',
      amount: 'Amount',
      addressFormat: 'Address Format:',
      confirmations: 'Confirmations: ',
      outputScript: 'Output Script: ',
      transactionId: 'Transaction Id: ',
      transactionVout: 'Transaction Vout: ',
    },
  },
  transactions: {
    empty: 'No on-chain transactions found',
    ago: '{time} ago',
    unconfirmed: 'Unconfirmed',
    columns: {
      type: 'Type',
      date: 'Date',
      sats: 'Sats',
      fee: 'Fee',
      confirmations: 'Confirmations',
      blockHeight: 'Block Height',
      outputAddresses: 'Output Addresses',
      transaction: 'Transaction',
      actions: 'Actions',
    },
  },
  cpfp: {
    action: 'Speed up (CPFP)',
    title: 'Speed up transaction (CPFP)',
    explanation:
      'Child pays for parent: the wallet spends its own output of this unconfirmed transaction in a new transaction with a higher fee, so miners take both together.',
    rbfNote:
      'Channel funding transactions can not be replaced (RBF): the channel id depends on the txid, so CPFP is the way to speed them up.',
    noWalletOutput:
      'This transaction has no output belonging to the wallet, so it can not be sped up with CPFP.',
    noWalletOutputShort: 'No wallet output',
    output: 'Wallet output used',
    parent: 'Current transaction',
    parentFee: '{fee} sats over {vsize} vB ({rate} sat/vB)',
    parentFeeUnknown: 'fee unknown (incoming), assumed 0',
    targetRate: 'Target fee rate for parent + child (sat/vB)',
    estimate:
      'Child at {childRate} sat/vB ≈ {childFee} sats. LND may spend up to {budget} sats if it has to raise the fee.',
    minWarning:
      'Most XBT pools only mine transactions paying at least 1 sat/vB.',
    submit: 'Speed up',
    success:
      'Fee bump requested: child at {childRate} sat/vB (package ≈ {packageRate} sat/vB).',
  },
  pending: {
    cpfpOf: 'CPFP of {parent}',
    title: 'Pending transactions',
    kind: 'Type',
    kinds: {
      cpfp: 'CPFP',
      send: 'Sent',
      receive: 'Received',
      channel_open: 'Channel open',
      channel_close: 'Channel close',
      splice: 'Splice',
      sweep: 'Sweep',
      other: 'Other',
    },
  },
  bump: {
    title: 'Speed up transaction',
    actionBoth: 'Speed up',
    notPossible: 'Can not be sped up',
    current: 'Now pays {fee} sats over {vsize} vB ({rate} sat/vB).',
    currentUnknown:
      'The current fee is unknown (the inputs are not ours); counted as 0.',
    rbf: 'Replace (RBF)',
    cpfp: 'Child pays (CPFP)',
    rbfHelp:
      'Signs the same transaction again with a higher fee, taken from your change. The network asks a replacement to pay at least {min} sat/vB (the current fee plus 1 sat/vB).',
    cpfpHelp:
      'Spends your output of this transaction in a new one with enough fee for both to reach the rate you ask. Decimals allowed: 1.2 sat/vB is fine.',
    noRbf: 'RBF is not offered:',
    refusal: {
      channel_tx:
        'it opens, closes or splices a channel, and the channel depends on its txid; use CPFP.',
      sweep: 'LND sweeps it itself.',
      not_ours: 'you did not send it.',
      foreign_inputs: 'it spends coins that are not yours.',
      no_change: 'it has no change to pay a higher fee.',
      unknown_tx: 'the raw transaction could not be read.',
      unknown_fee: 'its current fee is unknown.',
    },
    rateRbf: 'New fee rate (sat/vB)',
    rateCpfp: 'Fee rate for both together (sat/vB)',
    belowOne: 'Most pools only mine from 1 sat/vB.',
    review: 'Review',
    method: 'Method',
    newFee: 'New fee',
    childFee: 'Child fee',
    packageRate: 'Both together',
    before: 'Before',
    walletOutput: 'Back to your wallet',
    rbfConfirm:
      'The new transaction replaces the old one: only one of them can confirm.',
    cpfpConfirm:
      'The child goes to a new address of your wallet and is broadcast right away.',
    back: 'Back',
    confirm: 'Sign and broadcast',
    done: 'Broadcast: {txid}',
  },
  splice: {
    inferred: 'deduced',
    inferredHelp:
      'LND no longer keeps this splice: amount and initiator come from the transaction on chain.',
    peerPrivate: 'private node {key}',
    localIn: 'added by you',
    localOut: 'taken out by you',
    remoteIn: 'added by the peer',
    remoteOut: 'taken out by the peer',
    byYou: 'started by you',
    byPeer: 'started by the peer',
    byBoth: 'started by both',
    toast: 'Splice with {peer}: {amounts} {by}',
    toastPlain: 'Splice transaction seen',
  },
  links: {
    fromPending: 'Comes from pending transaction {n}',
    createsUtxos: 'Creates the coins {rows} of the list below',
    noUtxos: 'Leaves no coin in the wallet',
  },
};
