import type { PartialMessages } from '../../index';

export const chain: PartialMessages['chain'] = {
  title: 'Cadena',
  tabs: {
    utxos: 'UTXOs',
    transactions: 'Transacciones',
  },
  utxos: {
    empty: 'No hay UTXOs',
    columns: {
      sats: 'Sats',
      confirmations: 'Confirmaciones',
      since: 'Desde',
      address: 'Dirección',
      format: 'Formato',
    },
    card: {
      address: 'Dirección',
      amount: 'Importe',
      addressFormat: 'Formato de dirección:',
      confirmations: 'Confirmaciones: ',
      outputScript: 'Script de salida: ',
      transactionId: 'Id de transacción: ',
      transactionVout: 'Salida (vout): ',
    },
  },
  transactions: {
    empty: 'No hay transacciones on-chain',
    ago: 'hace {time}',
    unconfirmed: 'Sin confirmar',
    columns: {
      type: 'Tipo',
      date: 'Fecha',
      sats: 'Sats',
      fee: 'Comisión',
      confirmations: 'Confirmaciones',
      blockHeight: 'Altura de bloque',
      outputAddresses: 'Direcciones de salida',
      transaction: 'Transacción',
      actions: 'Acciones',
    },
  },
  cpfp: {
    action: 'Acelerar (CPFP)',
    title: 'Acelerar transacción (CPFP)',
    explanation:
      'El hijo paga por el padre: la cartera gasta su propia salida de esta transacción sin confirmar en una nueva transacción con más comisión, y los mineros se llevan las dos juntas.',
    rbfNote:
      'Las transacciones de apertura de canal no se pueden reemplazar (RBF): el id del canal depende del txid, así que la forma de acelerarlas es CPFP.',
    noWalletOutput:
      'Esta transacción no tiene ninguna salida de la cartera, así que no se puede acelerar con CPFP.',
    noWalletOutputShort: 'Sin salida propia',
    output: 'Salida de la cartera que se usa',
    parent: 'Transacción actual',
    parentFee: '{fee} sats en {vsize} vB ({rate} sat/vB)',
    parentFeeUnknown: 'comisión desconocida (entrante), se cuenta como 0',
    targetRate: 'Comisión objetivo para padre + hijo (sat/vB)',
    estimate:
      'Hijo a {childRate} sat/vB ≈ {childFee} sats. LND puede gastar hasta {budget} sats si tiene que subir la comisión.',
    minWarning:
      'La mayoría de pools de XBT solo minan transacciones que pagan al menos 1 sat/vB.',
    submit: 'Acelerar',
    success:
      'Aceleración solicitada: hijo a {childRate} sat/vB (paquete ≈ {packageRate} sat/vB).',
  },
  pending: {
    cpfpOf: 'CPFP de {parent}',
    title: 'Transacciones pendientes',
    kind: 'Tipo',
    kinds: {
      cpfp: 'CPFP',
      send: 'Enviada',
      receive: 'Recibida',
      channel_open: 'Apertura de canal',
      channel_close: 'Cierre de canal',
      splice: 'Splice',
      sweep: 'Barrido',
      other: 'Otra',
    },
  },
  bump: {
    title: 'Acelerar transacción',
    actionBoth: 'Acelerar',
    notPossible: 'No se puede acelerar',
    current: 'Ahora paga {fee} sats por {vsize} vB ({rate} sat/vB).',
    currentUnknown:
      'No se sabe la comisión actual (las entradas no son tuyas); se cuenta como 0.',
    rbf: 'Reemplazar (RBF)',
    cpfp: 'El hijo paga (CPFP)',
    rbfHelp:
      'Firma otra vez la misma transacción con más comisión, que sale de tu cambio. La red pide que un reemplazo pague al menos {min} sat/vB (la comisión actual más 1 sat/vB).',
    cpfpHelp:
      'Gasta tu salida de esta transacción en otra nueva con comisión suficiente para que las dos juntas lleguen a la tasa que pidas. Con decimales: 1,2 sat/vB vale.',
    noRbf: 'No se ofrece RBF:',
    refusal: {
      channel_tx:
        'abre, cierra o hace splice de un canal, y el canal depende de su txid; usa CPFP.',
      sweep: 'la barre LND por su cuenta.',
      not_ours: 'no la enviaste tú.',
      foreign_inputs: 'gasta monedas que no son tuyas.',
      no_change: 'no tiene cambio del que sacar más comisión.',
      unknown_tx: 'no se pudo leer la transacción.',
      unknown_fee: 'no se sabe su comisión actual.',
    },
    rateRbf: 'Nueva tasa (sat/vB)',
    rateCpfp: 'Tasa de las dos juntas (sat/vB)',
    belowOne: 'La mayoría de pools solo minan desde 1 sat/vB.',
    review: 'Revisar',
    method: 'Método',
    newFee: 'Comisión nueva',
    childFee: 'Comisión del hijo',
    packageRate: 'Las dos juntas',
    before: 'Antes',
    walletOutput: 'Vuelve a tu cartera',
    rbfConfirm:
      'La transacción nueva sustituye a la vieja: solo una de las dos puede confirmarse.',
    cpfpConfirm:
      'El hijo va a una dirección nueva de tu cartera y se emite al momento.',
    back: 'Atrás',
    confirm: 'Firmar y emitir',
    done: 'Emitida: {txid}',
  },
  splice: {
    inferred: 'deducido',
    inferredHelp:
      'LND ya no guarda este splice: importe e iniciador salen de la transacción en cadena.',
    peerPrivate: 'nodo privado {key}',
    localIn: 'los pones tú',
    localOut: 'los sacas tú',
    remoteIn: 'los pone el otro',
    remoteOut: 'los saca el otro',
    byYou: 'lo iniciaste tú',
    byPeer: 'lo inició el otro nodo',
    byBoth: 'lo iniciasteis los dos',
    toast: 'Splice con {peer}: {amounts} {by}',
    toastPlain: 'Se ha visto una transacción de splice',
  },
  links: {
    fromPending: 'Sale de la transacción pendiente {n}',
    createsUtxos: 'Crea las monedas {rows} de la lista de abajo',
    noUtxos: 'No deja ninguna moneda en la cartera',
  },
};
