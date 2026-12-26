export const change = {
  typeChoice: 'Cambio a',
  label: 'Cambio',
  none: 'Sin cambio (sale todo)',
  newAddress: 'dirección nueva de tu cartera',
  type: {
    p2wpkh: 'P2WPKH (bc1q)',
    p2tr: 'P2TR (bc1p)',
    p2wsh: 'P2WSH',
    p2pkh: 'P2PKH (antigua)',
    p2sh: 'P2SH',
    unknown: 'tipo desconocido',
  },
  settings: {
    title: 'Cambio on-chain',
    description:
      'Tipo de dirección del cambio de todas las transacciones que monta ThunderHub: envíos on-chain, aperturas de canal con control de monedas, CPFP y fondos que un splice devuelve a la cartera. Cada confirmación enseña la dirección exacta del cambio antes de firmar nada.',
    p2wpkhHelp: 'Direcciones bc1q…, la opción por defecto.',
    p2trHelp: 'Direcciones bc1p…, las que usa LND para su propio cambio.',
    saved: 'Tipo de cambio guardado',
    lndNote:
      'Las transacciones que monta LND por su cuenta siguen con lo que elige LND (P2TR): aperturas en modo "LND" (desde 1 sat/vB), barridos de canales cerrados y los swaps de Kiloswap. El cambio de un splice-in lo pone Lightning Fork (P2WPKH en esta versión).',
  },
  coins: {
    toggle: 'Elegir monedas (control de monedas)',
    help: 'Solo se gastan las monedas marcadas. Con "Enviar todo" salen todas ellas, menos la comisión. Sin marcar ninguna: ThunderHub elige monedas confirmadas, las más grandes primero.',
    selected: '{count} monedas · {total} sats marcadas',
    none: 'Ninguna marcada: se eligen solas',
    empty: 'No hay monedas en la cartera.',
    unconfirmed: 'sin confirmar',
    confs: '{count} conf.',
    clear: 'Desmarcar',
    spent: 'Monedas que se gastan',
  },
  send: {
    review: 'Revisar',
    reviewTitle: 'Comprueba antes de enviar',
    destination: 'Destino',
    amount: 'Importe',
    fee: 'Comisión',
    feeHint: '{fee} sats · {rate} sat/vB',
    feeDetail: '{fee} sats · {rate} sat/vB · {vsize} vB',
    inputs: 'Monedas que se gastan',
    inputsDetail: '{count} · {total} sats',
    reserve:
      'La cartera guarda {reserve} sats para acelerar los cierres de canales con anclas.',
    expires: 'Esta revisión reserva las monedas 5 minutos.',
    confirm: 'Firmar y enviar',
    sent: 'Enviado: {txid}',
    lowRate:
      'Por debajo de 1 sat/vB puede que algunos nodos y pools no la acepten.',
  },
  splice: {
    changeByNode:
      'Cambio: una dirección nueva de tu cartera que pone Lightning Fork al firmar ({type}). Se muestra abajo cuando esté firmado.',
    changeByNodeUnknownType:
      'Cambio: una dirección nueva de tu cartera que pone Lightning Fork al firmar (P2WPKH, bc1q, en esta versión; aún no se puede elegir). Se muestra abajo cuando esté firmado.',
    destinationWallet: 'Los fondos que salen van a',
    destinationClose: 'Este canal solo paga a su dirección de cierre',
    walletOutputs: 'Vuelve a tu cartera',
  },
  bump: {
    walletOutput: 'Vuelve a tu cartera',
    rbfKeeps: 'El RBF mantiene la misma salida de cambio, más pequeña.',
  },
};
