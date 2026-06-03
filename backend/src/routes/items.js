const express = require('express');
const { getDb, auditarCambios } = require('../db/database');
const { requireAuth, requireCapacidad } = require('../utils/permisos');

const router = express.Router();

router.get('/', requireAuth, requireCapacidad('item:ver'), (req, res) => {
  const db = getDb();
  const {
    estatus, marca, flete, oc_id, folio_rq3, folio_cliente,
    q, desde, hasta, con_folio_corte, congelada
  } = req.query;

  let sql = `
    SELECT i.*,
           oc.folio_rq3,
           oc.folio_cliente,
           oc.congelada AS oc_congelada,
           c.nombre AS cliente_nombre,
           COALESCE(s.cantidad, 0) AS stock_disponible,
           (i.cantidad_solicitada - COALESCE(i.cantidad_comprada, 0)) AS cantidad_pendiente
    FROM items_oc i
    JOIN ordenes_compra oc ON oc.id = i.oc_id
    JOIN clientes c ON c.id = oc.cliente_id
    LEFT JOIN stock_local s ON s.sku = i.sku
    WHERE 1=1
  `;
  const params = [];

  if (estatus) {
    sql += ' AND i.estatus = ?';
    params.push(estatus);
  }

  if (marca) {
    sql += ' AND i.marca = ?';
    params.push(marca);
  }

  if (flete) {
    sql += ' AND i.flete = ?';
    params.push(flete);
  }

  if (oc_id) {
    sql += ' AND i.oc_id = ?';
    params.push(oc_id);
  }

  if (folio_rq3) {
    sql += ' AND oc.folio_rq3 LIKE ?';
    params.push(`%${folio_rq3}%`);
  }

  if (folio_cliente) {
    sql += ' AND oc.folio_cliente LIKE ?';
    params.push(`%${folio_cliente}%`);
  }

  if (q) {
    sql += ' AND (i.sku LIKE ? OR i.descripcion LIKE ? OR oc.folio_rq3 LIKE ? OR oc.folio_cliente LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }

  if (desde) {
    sql += ' AND i.created_at >= ?';
    params.push(desde);
  }

  if (hasta) {
    sql += ' AND i.created_at <= ?';
    params.push(hasta + ' 23:59:59');
  }

  if (con_folio_corte === '0') {
    sql += ' AND i.folio_corte IS NULL';
  } else if (con_folio_corte === '1') {
    sql += ' AND i.folio_corte IS NOT NULL';
  }

  if (congelada !== undefined) {
    sql += ' AND oc.congelada = ?';
    params.push(congelada === '1' ? 1 : 0);
  }

  sql += ' ORDER BY i.created_at DESC, i.id DESC';
  const items = db.prepare(sql).all(...params);

  const notasStmt = db.prepare(`
    SELECT nr.id, nr.nombre
    FROM item_notas inn
    JOIN notas_rapidas nr ON nr.id = inn.nota_rapida_id
    WHERE inn.item_id = ?
  `);

  for (const item of items) {
    item.notas = notasStmt.all(item.id);
  }

  res.json(items);
});

router.get('/resumen-sku', requireAuth, requireCapacidad('item:ver'), (req, res) => {
  const db = getDb();
  const { estatus, marca, flete, desde, hasta, congelada } = req.query;

  let sql = `
    SELECT i.sku,
           i.descripcion,
           i.marca,
           SUM(i.cantidad_solicitada - COALESCE(i.cantidad_comprada, 0)) AS cantidad_total_pendiente,
           COUNT(*) AS items_count,
           MIN(i.created_at) AS fecha_primera_solicitud
    FROM items_oc i
    JOIN ordenes_compra oc ON oc.id = i.oc_id
    WHERE i.folio_corte IS NULL
  `;
  const params = [];

  if (estatus) {
    sql += ' AND i.estatus = ?';
    params.push(estatus);
  }

  if (marca) {
    sql += ' AND i.marca = ?';
    params.push(marca);
  }

  if (flete) {
    sql += ' AND i.flete = ?';
    params.push(flete);
  }

  if (desde) {
    sql += ' AND i.created_at >= ?';
    params.push(desde);
  }

  if (hasta) {
    sql += ' AND i.created_at <= ?';
    params.push(hasta + ' 23:59:59');
  }

  if (congelada !== undefined) {
    sql += ' AND oc.congelada = ?';
    params.push(congelada === '1' ? 1 : 0);
  } else {
    sql += ' AND oc.congelada = 0';
  }

  sql += ' GROUP BY i.sku ORDER BY i.sku';
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', requireAuth, requireCapacidad('item:ver'), (req, res) => {
  const db = getDb();
  const item = db.prepare(`
    SELECT i.*,
           oc.folio_rq3,
           oc.folio_cliente,
           oc.congelada AS oc_congelada,
           c.nombre AS cliente_nombre,
           COALESCE(s.cantidad, 0) AS stock_disponible
    FROM items_oc i
    JOIN ordenes_compra oc ON oc.id = i.oc_id
    JOIN clientes c ON c.id = oc.cliente_id
    LEFT JOIN stock_local s ON s.sku = i.sku
    WHERE i.id = ?
  `).get(req.params.id);

  if (!item) {
    return res.status(404).json({ error: 'Item no encontrado' });
  }

  item.notas = db.prepare(`
    SELECT nr.id, nr.nombre
    FROM item_notas inn
    JOIN notas_rapidas nr ON nr.id = inn.nota_rapida_id
    WHERE inn.item_id = ?
  `).all(item.id);

  res.json(item);
});

router.put('/:id', requireAuth, requireCapacidad('item:editar'), (req, res) => {
  const db = getDb();
  const antes = db.prepare('SELECT * FROM items_oc WHERE id = ?').get(req.params.id);

  if (!antes) {
    return res.status(404).json({ error: 'Item no encontrado' });
  }

  const oc = db.prepare('SELECT * FROM ordenes_compra WHERE id = ?').get(antes.oc_id);
  if (oc.congelada) {
    return res.status(403).json({ error: 'No se puede editar un item de una orden congelada' });
  }

  const {
    cantidad_comprada, folio_proveedor, fecha_estimada_llegada,
    fecha_recepcion, estatus, estatus_pedido, notas_rapidas
  } = req.body;

  const ESTATUS_VALIDOS = [
    'capturado', 'pedido_a_proveedor', 'pedido', 'recibido_en_msp',
    'orden_de_facturacion', 'facturado', 'programado_para_entrega',
    'entregado', 'en_cobranza'
  ];

  const despues = {
    cantidad_comprada: cantidad_comprada !== undefined ? parseInt(cantidad_comprada, 10) : antes.cantidad_comprada,
    folio_proveedor: folio_proveedor !== undefined ? (folio_proveedor || null) : antes.folio_proveedor,
    fecha_estimada_llegada: fecha_estimada_llegada !== undefined ? (fecha_estimada_llegada || null) : antes.fecha_estimada_llegada,
    fecha_recepcion: fecha_recepcion !== undefined ? (fecha_recepcion || null) : antes.fecha_recepcion,
    estatus: estatus || antes.estatus,
    estatus_pedido: estatus_pedido !== undefined ? (estatus_pedido || null) : antes.estatus_pedido
  };

  if (!ESTATUS_VALIDOS.includes(despues.estatus)) {
    return res.status(400).json({ error: 'Estatus inválido' });
  }

  const actualizarItem = db.transaction(() => {
    db.prepare(`
      UPDATE items_oc
      SET cantidad_comprada = ?,
          folio_proveedor = ?,
          fecha_estimada_llegada = ?,
          fecha_recepcion = ?,
          estatus = ?,
          estatus_pedido = ?,
          updated_at = datetime('now','localtime')
      WHERE id = ?
    `).run(
      despues.cantidad_comprada,
      despues.folio_proveedor,
      despues.fecha_estimada_llegada,
      despues.fecha_recepcion,
      despues.estatus,
      despues.estatus_pedido,
      antes.id
    );

    if (notas_rapidas !== undefined) {
      db.prepare('DELETE FROM item_notas WHERE item_id = ?').run(antes.id);

      if (Array.isArray(notas_rapidas) && notas_rapidas.length > 0) {
        const insertNota = db.prepare(`
          INSERT OR IGNORE INTO item_notas (item_id, nota_rapida_id) VALUES (?, ?)
        `);
        for (const notaId of notas_rapidas) {
          insertNota.run(antes.id, parseInt(notaId, 10));
        }
      }
    }

    auditarCambios(db, 'items_oc', antes.id, antes, despues, req.session.usuario.id);
  });

  actualizarItem();

  const item = db.prepare(`
    SELECT i.*,
           oc.folio_rq3,
           oc.folio_cliente,
           oc.congelada AS oc_congelada,
           c.nombre AS cliente_nombre,
           COALESCE(s.cantidad, 0) AS stock_disponible
    FROM items_oc i
    JOIN ordenes_compra oc ON oc.id = i.oc_id
    JOIN clientes c ON c.id = oc.cliente_id
    LEFT JOIN stock_local s ON s.sku = i.sku
    WHERE i.id = ?
  `).get(antes.id);

  item.notas = db.prepare(`
    SELECT nr.id, nr.nombre
    FROM item_notas inn
    JOIN notas_rapidas nr ON nr.id = inn.nota_rapida_id
    WHERE inn.item_id = ?
  `).all(item.id);

  res.json(item);
});

router.post('/:id/notas', requireAuth, requireCapacidad('item:editar'), (req, res) => {
  const db = getDb();
  const item = db.prepare('SELECT * FROM items_oc WHERE id = ?').get(req.params.id);

  if (!item) {
    return res.status(404).json({ error: 'Item no encontrado' });
  }

  const oc = db.prepare('SELECT * FROM ordenes_compra WHERE id = ?').get(item.oc_id);
  if (oc.congelada) {
    return res.status(403).json({ error: 'No se puede editar un item de una orden congelada' });
  }

  const { notas_rapidas } = req.body;
  if (!Array.isArray(notas_rapidas)) {
    return res.status(400).json({ error: 'notas_rapidas debe ser un array' });
  }

  const actualizarNotas = db.transaction(() => {
    db.prepare('DELETE FROM item_notas WHERE item_id = ?').run(item.id);

    if (notas_rapidas.length > 0) {
      const insertNota = db.prepare(`
        INSERT OR IGNORE INTO item_notas (item_id, nota_rapida_id) VALUES (?, ?)
      `);
      for (const notaId of notas_rapidas) {
        insertNota.run(item.id, parseInt(notaId, 10));
      }
    }
  });

  actualizarNotas();

  const notas = db.prepare(`
    SELECT nr.id, nr.nombre
    FROM item_notas inn
    JOIN notas_rapidas nr ON nr.id = inn.nota_rapida_id
    WHERE inn.item_id = ?
  `).all(item.id);

  res.json({ notas });
});

module.exports = router;
