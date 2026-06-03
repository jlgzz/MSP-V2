const express = require('express');
const path = require('path');
const fs = require('fs');
const { getDb, auditarCambios } = require('../db/database');
const { requireAuth, requireCapacidad } = require('../utils/permisos');
const { uploadOC, uploadAdicional, handleMulterError } = require('../middleware/upload');
const { siguienteRQ3 } = require('../utils/folios');

const router = express.Router();

function puedeEditarOC(db, oc, usuario) {
  if (usuario.rol === 'soporte') return true;
  if (oc.vendedor_id === usuario.id) return true;
  return false;
}

function puedeDescongelarOC(oc, usuario) {
  if (usuario.rol === 'soporte') return true;
  if (usuario.rol === 'almacen' || usuario.rol === 'administracion') return true;
  if (oc.vendedor_id === usuario.id) return true;
  return false;
}

function ocConDetalle(db, id) {
  const oc = db.prepare(`
    SELECT oc.*,
           c.nombre AS cliente_nombre,
           c.dias_credito AS cliente_dias_credito,
           u.nombre AS vendedor_nombre
    FROM ordenes_compra oc
    JOIN clientes c ON c.id = oc.cliente_id
    JOIN usuarios u ON u.id = oc.vendedor_id
    WHERE oc.id = ?
  `).get(id);

  if (!oc) return null;

  const items = db.prepare(`
    SELECT i.*,
           COALESCE(s.cantidad, 0) AS stock_disponible
    FROM items_oc i
    LEFT JOIN stock_local s ON s.sku = i.sku
    WHERE i.oc_id = ?
    ORDER BY i.id
  `).all(id);

  const archivos = db.prepare(`
    SELECT * FROM oc_archivos WHERE oc_id = ? ORDER BY tipo, created_at
  `).all(id);

  const resumen = db.prepare(`
    SELECT estatus, COUNT(*) AS total
    FROM items_oc WHERE oc_id = ?
    GROUP BY estatus
  `).all(id);

  oc.items = items;
  oc.archivos = archivos;
  oc.items_resumen = resumen;
  oc.items_total = items.length;

  return oc;
}

router.get('/', requireAuth, requireCapacidad('oc:ver'), (req, res) => {
  const db = getDb();
  const usuario = req.session.usuario;
  const { cliente_id, vendedor_id, estatus_item, q, desde, hasta, congelada } = req.query;

  let sql = `
    SELECT oc.*,
           c.nombre AS cliente_nombre,
           u.nombre AS vendedor_nombre,
           (SELECT COUNT(*) FROM items_oc i WHERE i.oc_id = oc.id) AS items_total
    FROM ordenes_compra oc
    JOIN clientes c ON c.id = oc.cliente_id
    JOIN usuarios u ON u.id = oc.vendedor_id
    WHERE 1=1
  `;
  const params = [];

  if (usuario.rol === 'vendedor') {
    sql += ' AND oc.vendedor_id = ?';
    params.push(usuario.id);
  }

  if (cliente_id) {
    sql += ' AND oc.cliente_id = ?';
    params.push(cliente_id);
  }

  if (vendedor_id) {
    sql += ' AND oc.vendedor_id = ?';
    params.push(vendedor_id);
  }

  if (q) {
    sql += ' AND (oc.folio_rq3 LIKE ? OR oc.folio_cliente LIKE ? OR c.nombre LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  if (desde) {
    sql += ' AND oc.created_at >= ?';
    params.push(desde);
  }

  if (hasta) {
    sql += ' AND oc.created_at <= ?';
    params.push(hasta + ' 23:59:59');
  }

  if (congelada !== undefined) {
    sql += ' AND oc.congelada = ?';
    params.push(congelada === '1' ? 1 : 0);
  }

  if (estatus_item) {
    sql += ' AND oc.id IN (SELECT oc_id FROM items_oc WHERE estatus = ?)';
    params.push(estatus_item);
  }

  sql += ' ORDER BY oc.id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', requireAuth, requireCapacidad('oc:ver'), (req, res) => {
  const oc = ocConDetalle(getDb(), req.params.id);
  if (!oc) {
    return res.status(404).json({ error: 'Orden no encontrada' });
  }
  res.json(oc);
});

router.post('/', requireAuth, requireCapacidad('oc:crear'),
  uploadOC.single('pdf_oc'), handleMulterError, (req, res) => {
  const { folio_cliente, cliente_id, notas, items } = req.body;

  if (!folio_cliente?.trim()) {
    return res.status(400).json({ error: 'Folio del cliente es obligatorio' });
  }

  if (!cliente_id) {
    return res.status(400).json({ error: 'Cliente es obligatorio' });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'PDF de la orden es obligatorio' });
  }

  if (!items || (Array.isArray(items) && items.length === 0)) {
    return res.status(400).json({ error: 'Debe agregar al menos un item' });
  }

  const db = getDb();
  const cliente = db.prepare('SELECT id FROM clientes WHERE id = ? AND activo = 1').get(cliente_id);
  if (!cliente) {
    return res.status(400).json({ error: 'Cliente no encontrado o inactivo' });
  }

  const folio_rq3 = siguienteRQ3();
  const pdf_oc = `uploads/oc/${req.file.filename}`;

  const crearOC = db.transaction(() => {
    const { lastInsertRowid: ocId } = db.prepare(`
      INSERT INTO ordenes_compra (folio_rq3, folio_cliente, cliente_id, vendedor_id, pdf_oc, notas)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      folio_rq3,
      folio_cliente.trim(),
      parseInt(cliente_id, 10),
      req.session.usuario.id,
      pdf_oc,
      notas || null
    );

    db.prepare(`
      INSERT INTO oc_archivos (oc_id, tipo, nombre, ruta, subido_por)
      VALUES (?, 'oc', ?, ?, ?)
    `).run(ocId, req.file.originalname, pdf_oc, req.session.usuario.id);

    const itemsArray = Array.isArray(items) ? items : [items];
    const itemStmt = db.prepare(`
      INSERT INTO items_oc (oc_id, producto_id, sku, descripcion, marca, cantidad_solicitada, precio, moneda, flete)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of itemsArray) {
      const producto = db.prepare('SELECT id FROM catalogo_productos WHERE sku = ? AND activo = 1')
        .get(item.sku?.trim().toUpperCase());

      itemStmt.run(
        ocId,
        producto?.id || null,
        item.sku.trim().toUpperCase(),
        item.descripcion.trim(),
        item.marca,
        parseInt(item.cantidad_solicitada, 10),
        parseFloat(item.precio) || 0,
        item.moneda || 'MXN',
        item.flete || 'normal'
      );
    }

    return ocId;
  });

  try {
    const ocId = crearOC();
    res.status(201).json(ocConDetalle(db, ocId));
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Folio duplicado' });
    }
    throw err;
  }
});

router.put('/:id', requireAuth, requireCapacidad('oc:editar'), (req, res) => {
  const db = getDb();
  const oc = db.prepare('SELECT * FROM ordenes_compra WHERE id = ?').get(req.params.id);

  if (!oc) {
    return res.status(404).json({ error: 'Orden no encontrada' });
  }

  if (!puedeEditarOC(db, oc, req.session.usuario)) {
    return res.status(403).json({ error: 'Sin permiso para editar esta orden' });
  }

  const { notas } = req.body;
  const antes = { notas: oc.notas };
  const despues = { notas: notas !== undefined ? (notas || null) : oc.notas };

  db.prepare(`
    UPDATE ordenes_compra
    SET notas = ?, updated_at = datetime('now','localtime')
    WHERE id = ?
  `).run(despues.notas, oc.id);

  auditarCambios(db, 'ordenes_compra', oc.id, antes, despues, req.session.usuario.id);
  res.json(ocConDetalle(db, oc.id));
});

router.post('/:id/archivos', requireAuth, requireCapacidad('oc:editar'),
  uploadAdicional.array('archivos', 10), handleMulterError, (req, res) => {
  const db = getDb();
  const oc = db.prepare('SELECT * FROM ordenes_compra WHERE id = ?').get(req.params.id);

  if (!oc) {
    return res.status(404).json({ error: 'Orden no encontrada' });
  }

  if (!puedeEditarOC(db, oc, req.session.usuario)) {
    return res.status(403).json({ error: 'Sin permiso para modificar esta orden' });
  }

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'Debe subir al menos un archivo' });
  }

  const insertStmt = db.prepare(`
    INSERT INTO oc_archivos (oc_id, tipo, nombre, ruta, subido_por)
    VALUES (?, 'extra', ?, ?, ?)
  `);

  const archivos = [];
  for (const file of req.files) {
    const ruta = `uploads/adicionales/${file.filename}`;
    const { lastInsertRowid } = insertStmt.run(
      oc.id,
      file.originalname,
      ruta,
      req.session.usuario.id
    );
    archivos.push(db.prepare('SELECT * FROM oc_archivos WHERE id = ?').get(lastInsertRowid));
  }

  res.status(201).json(archivos);
});

router.delete('/:id/archivos/:archivoId', requireAuth, requireCapacidad('oc:editar'), (req, res) => {
  const db = getDb();
  const oc = db.prepare('SELECT * FROM ordenes_compra WHERE id = ?').get(req.params.id);

  if (!oc) {
    return res.status(404).json({ error: 'Orden no encontrada' });
  }

  if (!puedeEditarOC(db, oc, req.session.usuario)) {
    return res.status(403).json({ error: 'Sin permiso para modificar esta orden' });
  }

  const archivo = db.prepare('SELECT * FROM oc_archivos WHERE id = ? AND oc_id = ?')
    .get(req.params.archivoId, oc.id);

  if (!archivo) {
    return res.status(404).json({ error: 'Archivo no encontrado' });
  }

  db.prepare('DELETE FROM oc_archivos WHERE id = ?').run(archivo.id);

  const rutaFisica = path.join(__dirname, '../../', archivo.ruta);
  if (fs.existsSync(rutaFisica)) {
    fs.unlinkSync(rutaFisica);
  }

  res.json({ message: 'Archivo eliminado' });
});

router.put('/:id/archivo-oc', requireAuth, requireCapacidad('oc:editar'),
  uploadOC.single('pdf_oc'), handleMulterError, (req, res) => {
  const db = getDb();
  const oc = db.prepare('SELECT * FROM ordenes_compra WHERE id = ?').get(req.params.id);

  if (!oc) {
    return res.status(404).json({ error: 'Orden no encontrada' });
  }

  if (!puedeEditarOC(db, oc, req.session.usuario)) {
    return res.status(403).json({ error: 'Sin permiso para modificar esta orden' });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'Debe subir un archivo' });
  }

  const nuevoPdf = `uploads/oc/${req.file.filename}`;
  const antes = { pdf_oc: oc.pdf_oc };
  const despues = { pdf_oc: nuevoPdf };

  db.prepare(`
    UPDATE ordenes_compra
    SET pdf_oc = ?, updated_at = datetime('now','localtime')
    WHERE id = ?
  `).run(nuevoPdf, oc.id);

  db.prepare(`
    UPDATE oc_archivos
    SET ruta = ?, nombre = ?
    WHERE oc_id = ? AND tipo = 'oc'
  `).run(nuevoPdf, req.file.originalname, oc.id);

  if (antes.pdf_oc && antes.pdf_oc !== nuevoPdf) {
    const oldPath = path.join(__dirname, '../../', antes.pdf_oc);
    if (fs.existsSync(oldPath)) {
      fs.unlinkSync(oldPath);
    }
  }

  auditarCambios(db, 'ordenes_compra', oc.id, antes, despues, req.session.usuario.id);
  res.json(ocConDetalle(db, oc.id));
});

router.put('/:id/congelar', requireAuth, requireCapacidad('oc:editar'), (req, res) => {
  const db = getDb();
  const oc = db.prepare('SELECT * FROM ordenes_compra WHERE id = ?').get(req.params.id);

  if (!oc) {
    return res.status(404).json({ error: 'Orden no encontrada' });
  }

  if (!puedeDescongelarOC(oc, req.session.usuario)) {
    return res.status(403).json({ error: 'Sin permiso para descongelar esta orden' });
  }

  const antes = { congelada: oc.congelada };
  const despues = { congelada: oc.congelada ? 0 : 1 };

  db.prepare(`
    UPDATE ordenes_compra
    SET congelada = ?,
        congelada_por = ?,
        congelada_at = datetime('now','localtime'),
        updated_at = datetime('now','localtime')
    WHERE id = ?
  `).run(despues.congelada, req.session.usuario.id, oc.id);

  auditarCambios(db, 'ordenes_compra', oc.id, antes, despues, req.session.usuario.id);
  res.json(ocConDetalle(db, oc.id));
});

module.exports = router;
