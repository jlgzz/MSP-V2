const express = require('express');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../db/database');
const { requireAuth, requireCapacidad } = require('../utils/permisos');
const { siguienteCORTE, folioCorteANombreArchivo } = require('../utils/folios');

const router = express.Router();

const EXPORTS_DIR = path.join(__dirname, '../../exports/cortes');

function ensureExportsDir() {
  if (!fs.existsSync(EXPORTS_DIR)) {
    fs.mkdirSync(EXPORTS_DIR, { recursive: true });
  }
}

function generarCSV(items) {
  const BOM = '\uFEFF';
  const headers = [
    'RQ3', 'Folio Cliente', 'SKU', 'Descripción', 'Marca',
    'Cantidad Solicitada', 'Cantidad Comprada', 'Pendiente',
    'Flete', 'Folio Proveedor', 'Fecha Estimada', 'Cliente'
  ];

  const rows = items.map(item => [
    item.folio_rq3,
    item.folio_cliente,
    item.sku,
    `"${item.descripcion.replace(/"/g, '""')}"`,
    item.marca,
    item.cantidad_solicitada,
    item.cantidad_comprada || 0,
    item.cantidad_solicitada - (item.cantidad_comprada || 0),
    item.flete,
    item.folio_proveedor || '',
    item.fecha_estimada_llegada || '',
    `"${(item.cliente_nombre || '').replace(/"/g, '""')}"`
  ]);

  return BOM + headers.join(',') + '\n' + rows.map(r => r.join(',')).join('\n');
}

router.get('/', requireAuth, requireCapacidad('corte:ver'), (req, res) => {
  const db = getDb();
  const cortes = db.prepare(`
    SELECT c.*, u.nombre AS ejecutado_por_nombre
    FROM cortes c
    JOIN usuarios u ON u.id = c.ejecutado_por
    ORDER BY c.id DESC
  `).all();

  for (const corte of cortes) {
    corte.items_count = db.prepare(
      'SELECT COUNT(*) AS total FROM corte_items WHERE corte_id = ?'
    ).get(corte.id).total;
  }

  res.json(cortes);
});

router.get('/preview', requireAuth, requireCapacidad('corte:ver'), (req, res) => {
  const db = getDb();
  const { marca, flete, desde, hasta } = req.query;

  let sql = `
    SELECT i.*,
           oc.folio_rq3,
           oc.folio_cliente,
           c.nombre AS cliente_nombre,
           COALESCE(s.cantidad, 0) AS stock_disponible
    FROM items_oc i
    JOIN ordenes_compra oc ON oc.id = i.oc_id
    JOIN clientes c ON c.id = oc.cliente_id
    LEFT JOIN stock_local s ON s.sku = i.sku
    WHERE i.estatus = 'capturado'
      AND i.folio_corte IS NULL
      AND oc.congelada = 0
  `;
  const params = [];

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

  sql += ' ORDER BY i.marca, i.sku';
  const items = db.prepare(sql).all(...params);

  const resumenSku = {};
  for (const item of items) {
    if (!resumenSku[item.sku]) {
      resumenSku[item.sku] = {
        sku: item.sku,
        descripcion: item.descripcion,
        marca: item.marca,
        cantidad_total: 0,
        items_count: 0
      };
    }
    resumenSku[item.sku].cantidad_total += item.cantidad_solicitada - (item.cantidad_comprada || 0);
    resumenSku[item.sku].items_count++;
  }

  res.json({
    items,
    resumen: Object.values(resumenSku),
    total_items: items.length,
    total_skus: Object.keys(resumenSku).length
  });
});

router.post('/', requireAuth, requireCapacidad('corte:crear'), (req, res) => {
  const db = getDb();
  const { marca, flete, desde, hasta } = req.body;

  let sql = `
    SELECT i.*,
           oc.folio_rq3,
           oc.folio_cliente,
           c.nombre AS cliente_nombre,
           COALESCE(s.cantidad, 0) AS stock_disponible
    FROM items_oc i
    JOIN ordenes_compra oc ON oc.id = i.oc_id
    JOIN clientes c ON c.id = oc.cliente_id
    LEFT JOIN stock_local s ON s.sku = i.sku
    WHERE i.estatus = 'capturado'
      AND i.folio_corte IS NULL
      AND oc.congelada = 0
  `;
  const params = [];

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

  const items = db.prepare(sql).all(...params);

  if (items.length === 0) {
    return res.status(400).json({ error: 'No hay items pendientes para cortar' });
  }

  const folio = siguienteCORTE();
  const nombreArchivo = folioCorteANombreArchivo(folio);
  const csvContent = generarCSV(items);

  ensureExportsDir();
  const csvPath = path.join(EXPORTS_DIR, nombreArchivo);
  fs.writeFileSync(csvPath, csvContent, 'utf8');

  const csvRutaRelativa = `exports/cortes/${nombreArchivo}`;

  const ejecutarCorte = db.transaction(() => {
    const { lastInsertRowid: corteId } = db.prepare(`
      INSERT INTO cortes (folio, ejecutado_por, csv_ruta)
      VALUES (?, ?, ?)
    `).run(folio, req.session.usuario.id, csvRutaRelativa);

    const insertCorteItem = db.prepare(`
      INSERT INTO corte_items (corte_id, item_id, oc_folio_rq3, oc_folio_cliente, sku, descripcion, marca, cantidad, flete, stock_disponible)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const updateItem = db.prepare(`
      UPDATE items_oc
      SET estatus = 'pedido_a_proveedor',
          folio_corte = ?,
          updated_at = datetime('now','localtime')
      WHERE id = ?
    `);

    for (const item of items) {
      insertCorteItem.run(
        corteId, item.id, item.folio_rq3, item.folio_cliente,
        item.sku, item.descripcion, item.marca,
        item.cantidad_solicitada, item.flete, item.stock_disponible
      );
      updateItem.run(folio, item.id);
    }

    return corteId;
  });

  try {
    const corteId = ejecutarCorte();

    const corte = db.prepare(`
      SELECT c.*, u.nombre AS ejecutado_por_nombre
      FROM cortes c
      JOIN usuarios u ON u.id = c.ejecutado_por
      WHERE c.id = ?
    `).get(corteId);

    corte.items = db.prepare('SELECT * FROM corte_items WHERE corte_id = ?').get(corteId);
    corte.csv_url = `/api/cortes/${corteId}/csv`;

    res.status(201).json(corte);
  } catch (err) {
    if (fs.existsSync(csvPath)) {
      fs.unlinkSync(csvPath);
    }
    throw err;
  }
});

router.get('/:id', requireAuth, requireCapacidad('corte:ver'), (req, res) => {
  const db = getDb();
  const corte = db.prepare(`
    SELECT c.*, u.nombre AS ejecutado_por_nombre
    FROM cortes c
    JOIN usuarios u ON u.id = c.ejecutado_por
    WHERE c.id = ?
  `).get(req.params.id);

  if (!corte) {
    return res.status(404).json({ error: 'Corte no encontrado' });
  }

  corte.items = db.prepare('SELECT * FROM corte_items WHERE corte_id = ? ORDER BY sku').all(corte.id);
  corte.csv_url = `/api/cortes/${corte.id}/csv`;

  res.json(corte);
});

router.get('/:id/csv', requireAuth, requireCapacidad('corte:ver'), (req, res) => {
  const db = getDb();
  const corte = db.prepare('SELECT * FROM cortes WHERE id = ?').get(req.params.id);

  if (!corte) {
    return res.status(404).json({ error: 'Corte no encontrado' });
  }

  const csvPath = path.join(__dirname, '../../', corte.csv_ruta);
  if (!fs.existsSync(csvPath)) {
    return res.status(404).json({ error: 'Archivo CSV no encontrado' });
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${path.basename(corte.csv_ruta)}"`);
  res.sendFile(csvPath);
});

module.exports = router;
