const { getDb } = require('../db/database');

function siguienteRQ3() {
  const db = getDb();
  const result = db.prepare(`
    SELECT folio_rq3 FROM ordenes_compra 
    WHERE folio_rq3 LIKE 'RQ3-%' 
    ORDER BY id DESC 
    LIMIT 1
  `).get();

  if (!result) {
    return 'RQ3-00001';
  }

  const ultimo = parseInt(result.folio_rq3.split('-')[1], 10);
  const siguiente = ultimo + 1;
  return `RQ3-${String(siguiente).padStart(5, '0')}`;
}

function siguienteCORTE() {
  const db = getDb();
  const result = db.prepare(`
    SELECT folio FROM cortes 
    WHERE folio LIKE 'CORTE-%' 
    ORDER BY id DESC 
    LIMIT 1
  `).get();

  const ahora = new Date();
  const fecha = ahora.toISOString().slice(2, 4) + 
                ahora.toISOString().slice(5, 7) + 
                ahora.toISOString().slice(8, 10);
  const hora = ahora.toTimeString().slice(0, 5).replace(':', '-');

  if (!result) {
    return `CORTE-001-${fecha}-${hora}`;
  }

  const partes = result.folio.split('-');
  const numero = parseInt(partes[1], 10);
  const siguiente = numero + 1;
  return `CORTE-${String(siguiente).padStart(3, '0')}-${fecha}-${hora}`;
}

function folioCorteANombreArchivo(folio) {
  return folio.replace(/:/g, '-') + '.csv';
}

module.exports = {
  siguienteRQ3,
  siguienteCORTE,
  folioCorteANombreArchivo
};
