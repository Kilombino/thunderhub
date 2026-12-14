import type { PartialMessages } from '../../index';

export const splicings: PartialMessages['splicings'] = {
  title: 'Splicings',
  intro:
    'Todos los splices de cada canal, seguidos en cadena desde su primera transacción de apertura: capacidad antes y después, comisión y transacción, para que todo cuadre.',
  totals:
    '{count} splices ({in} de entrada, {out} de salida) · {fees} sats de comisiones',
  summary: '{count} splices · {from} → {to} sats · {fees} sats de comisiones',
  filter: 'Nodo, canal o txid',
  showClosed: 'También cerrados',
  empty: 'Todavía no hay splices.',
  open: 'Abierto',
  closed: 'Cerrado',
  columns: {
    date: 'Fecha',
    type: 'Tipo',
    amount: 'Cambio',
    capacity: 'Capacidad',
    fee: 'Comisión (tx)',
    by: 'Lo inició',
    tx: 'Transacción',
  },
  in: 'Splice-in',
  out: 'Splice-out',
  unknown: '?',
  unconfirmed: 'Sin confirmar',
  inferred: 'deducido',
  inferredHelp:
    'LND ya no guarda quién lo inició: deducido de la transacción (si hay entradas o salidas de tu cartera, fuiste tú).',
  approximate: 'Salida del canal deducida por el tipo de script',
  closedBy: 'Cerrado por',
  by: {
    local: 'Tú',
    remote: 'El otro nodo',
    both: 'Los dos',
    unknown: '—',
  },
  jobs: {
    title: 'Programados (cierre → splice-in)',
    line: 'Cierre con {from} → al canal con {to}',
    close: 'cierre',
    splice: 'splice',
    cancel: 'Cancelar',
    cancelConfirm:
      '¿Cancelar el splice-in programado? El cierre sigue; las monedas se quedan en la cartera.',
    cancelled: 'Splice-in cancelado',
    status: {
      closing: 'cerrando',
      ready: 'listo',
      waiting_target: 'esperando al canal',
      splicing: 'haciendo splice',
      spliced: 'splice enviado',
      done: 'hecho',
      failed: 'falló',
      cancelled: 'cancelado',
    },
  },
};
