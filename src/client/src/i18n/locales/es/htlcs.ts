export const htlcs = {
  title: 'HTLCs en vuelo',
  intro:
    'Cada pago que está bloqueado ahora mismo en un canal (HTLC): en qué sentido, cuánto, cuándo caduca y si es un reenvío o un pago de este nodo.',
  empty: 'No hay HTLCs en vuelo.',
  totals:
    '{count} HTLCs · {tokens} sats ({incoming} entrantes, {outgoing} salientes)',
  refresh: 'Actualizar',
  filter: 'Par, canal o hash',
  columns: {
    channel: 'Canal',
    peer: 'Par',
    direction: 'Sentido',
    amount: 'Importe',
    expiry: 'Caduca en',
    blocksLeft: 'Bloques que quedan',
    kind: 'Qué es',
    other: 'Otro lado',
    hash: 'Hash del pago',
  },
  direction: {
    in: 'Entrante',
    out: 'Saliente',
  },
  kind: {
    forward: 'Reenvío',
    payment: 'Pago propio',
    receive: 'Cobro de este nodo',
    unknown: 'Desconocido',
  },
  blocks: '{count} bloques (~{time})',
  expired: 'caducó hace {count} bloques',
  soon: 'Caduca en menos de 24 bloques',
  header: 'HTLCs',
  headerTooltip: '{count} HTLCs en vuelo, {tokens} sats: abrir la lista',
};
