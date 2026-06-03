const express = require('express');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const { getDb } = require('../db/database');
const { requireAuth, requireCapacidad } = require('../utils/permisos');
const { uploadStock, handleMulterError } = require('../middleware/upload');

const router = express.Router();

router.get('/', requireAuth, requireCapacidad('stock:ver'), (req, res) => {
  const db = getDb();
  const { q } = req.query;

  let sql = `
    SELECT s.*,
           cp.descripcion AS producto_descripcion,
           cp.marca AS producto_marca
    FROM stock_local s
    LEFT JOIN catalogo_productos cp ON cp.sku = s.sku
    WHERE 1=1
  `;
  const params = [];

  if (q) {
    sql += ' AND (s.sku LIKE ? OR cp.descripcion LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY s.sku';
  res.json(db.prepare(sql).all(...params));
});

router.get('/historial', requireAuth, requireCapacidad('stock:ver'), (req, res) => {
  const db = getDb();
  const historial = db.prepare(`
    SELECT sc.*, u.nombre AS cargado_por_nombre
    FROM stock_cargas sc
    JOIN usuarios u ON u.id = sc.cargado_por
    ORDER BY sc.id DESC
    LIMIT 50
  `).all();

  res.json(historial);
});

router.post('/cargar', requireAuth, requireCapacidad('stock:cargar'),
  uploadStock.single('archivo'), handleMulterError, (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Archivo requerido' });
  }

  const filePath = req.file.path;

  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet);

    if (data.length === 0) {
      return res.status(400).json({ error: 'El archivo está vacío' });
    }

    const skuCol = Object.keys(data[0]).find(k =>
      k.toLowerCase().includes('sku') || k.toLowerCase().includes('numero_parte') || k.toLowerCase().includes('número')
    );
    const cantCol = Object.keys(data[0]).find(k =>
      k.toLowerCase().includes('cantidad') || k.toLowerCase().includes('cant') || k.toLowerCase().includes('stock')
    );

    if (!skuCol || !cantCol) {
      return res.status(400).json({
        error: 'El archivo debe tener columnas de SKU y Cantidad'
      });
    }

    const db = getDb();

    const cargarStock = db.transaction(() => {
      const { lastInsertRowid: cargaId } = db.prepare(`
        INSERT INTO stock_cargas (cargado_por, archivo)
        VALUES (?, ?)
      `).run(req.session.usuario.id, req.file.filename);

      const upsertStmt = db.prepare(`
        INSERT INTO stock_local (sku, cantidad, updated_at)
        VALUES (?, ?, datetime('now','localtime'))
        ON CONFLICT(sku) DO UPDATE SET
          cantidad = excluded.cantidad,
          updated_at = datetime('now','localtime')
      `);

      let actualizados = 0;
      let errores = [];

      for (let i = 0; i < data.length; i++) {
        const row = data[i];
        const sku = row[skuCol]?.toString().trim().toUpperCase();
        const cantidad = parseInt(row[cantCol], 10);

        if (!sku || isNaN(cantidad)) {
          errores.push(`Fila ${i + 2}: SKU o cantidad inválida`);
          continue;
        }

        upsertStmt.run(sku, cantidad);
        actualizados++;
      }

      return { cargaId, actualizados, errores };
    });

    const resultado = cargarStock();

    res.json({
      message: `Stock actualizado: ${resultado.actualizados} registros`,
      actualizados: resultado.actualizados,
      errores: resultado.errores.length > 0 ? resultado.errores : undefined
    });
  } catch (err) {
    return res.status(400).json({ error: 'Error al procesar el archivo: ' + err.message });
  } finally {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

router.put('/:sku', requireAuth, requireCapacidad('stock:cargar'), (req, res) => {
  const db = getDb();
  const { cantidad } = req.body;

  if (cantidad === undefined || isNaN(parseInt(cantidad, 10))) {
    return res.status(400).json({ error: 'Cantidad inválida' });
  }

  const sku = req.params.sku.toUpperCase();

  db.prepare(`
    INSERT INTO stock_local (sku, cantidad, updated_at)
    VALUES (?, ?, datetime('now','localtime'))
    ON CONFLICT(sku) DO UPDATE SET
      cantidad = excluded.cantidad,
      updated_at = datetime('now','localtime')
  `).run(sku, parseInt(cantidad, 10));

  const stock = db.prepare(`
    SELECT s.*, cp.descripcion AS producto_descripcion
    FROM stock_local s
    LEFT JOIN catalogo_productos cp ON cp.sku = s.sku
    WHERE s.sku = ?
  `).get(sku);

  res.json(stock);
});

module.exports = router;
