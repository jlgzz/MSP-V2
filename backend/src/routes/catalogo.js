const express = require('express');
const { getDb, auditarCambios } = require('../db/database');
const { requireAuth, requireCapacidad } = require('../utils/permisos');

const router = express.Router();

router.get('/', requireAuth, requireCapacidad('catalogo:ver'), (req, res) => {
  const db = getDb();
  const { q, marca, activo } = req.query;

  let sql = 'SELECT * FROM catalogo_productos WHERE 1=1';
  const params = [];

  if (activo !== undefined) {
    sql += ' AND activo = ?';
    params.push(activo === '0' ? 0 : 1);
  } else {
    sql += ' AND activo = 1';
  }

  if (marca) {
    sql += ' AND marca = ?';
    params.push(marca);
  }

  if (q) {
    sql += ' AND (sku LIKE ? OR descripcion LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY sku';
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', requireAuth, requireCapacidad('catalogo:ver'), (req, res) => {
  const db = getDb();
  const producto = db.prepare('SELECT * FROM catalogo_productos WHERE id = ?').get(req.params.id);

  if (!producto) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }

  res.json(producto);
});

router.get('/sku/:sku', requireAuth, requireCapacidad('catalogo:ver'), (req, res) => {
  const db = getDb();
  const producto = db.prepare('SELECT * FROM catalogo_productos WHERE sku = ? AND activo = 1')
    .get(req.params.sku);

  if (!producto) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }

  res.json(producto);
});

router.post('/', requireAuth, requireCapacidad('catalogo:crear'), (req, res) => {
  const { sku, descripcion, marca, precio = 0, moneda = 'MXN' } = req.body;

  if (!sku?.trim() || !descripcion?.trim() || !marca) {
    return res.status(400).json({ error: 'SKU, descripción y marca son obligatorios' });
  }

  const marcasValidas = ['SMC', 'Phoenix Contact', 'Balluff', 'Rittal', 'Prevost', 'Otro'];
  if (!marcasValidas.includes(marca)) {
    return res.status(400).json({ error: 'Marca inválida' });
  }

  const monedasValidas = ['MXN', 'USD'];
  if (!monedasValidas.includes(moneda)) {
    return res.status(400).json({ error: 'Moneda inválida' });
  }

  const db = getDb();

  try {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO catalogo_productos (sku, descripcion, marca, precio, moneda, updated_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      sku.trim().toUpperCase(),
      descripcion.trim(),
      marca,
      parseFloat(precio) || 0,
      moneda,
      req.session.usuario.id
    );

    const producto = db.prepare('SELECT * FROM catalogo_productos WHERE id = ?').get(lastInsertRowid);
    res.status(201).json(producto);
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'El SKU ya está registrado' });
    }
    throw err;
  }
});

router.put('/:id', requireAuth, requireCapacidad('catalogo:editar'), (req, res) => {
  const db = getDb();
  const antes = db.prepare('SELECT * FROM catalogo_productos WHERE id = ?').get(req.params.id);

  if (!antes) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }

  const { sku, descripcion, marca, precio, moneda } = req.body;

  const despues = {
    sku: sku ? sku.trim().toUpperCase() : antes.sku,
    descripcion: descripcion?.trim() || antes.descripcion,
    marca: marca || antes.marca,
    precio: precio !== undefined ? parseFloat(precio) : antes.precio,
    moneda: moneda || antes.moneda,
    updated_by: req.session.usuario.id
  };

  const marcasValidas = ['SMC', 'Phoenix Contact', 'Balluff', 'Rittal', 'Prevost', 'Otro'];
  if (!marcasValidas.includes(despues.marca)) {
    return res.status(400).json({ error: 'Marca inválida' });
  }

  const monedasValidas = ['MXN', 'USD'];
  if (!monedasValidas.includes(despues.moneda)) {
    return res.status(400).json({ error: 'Moneda inválida' });
  }

  try {
    db.prepare(`
      UPDATE catalogo_productos
      SET sku = ?, descripcion = ?, marca = ?, precio = ?, moneda = ?,
          updated_at = datetime('now','localtime'), updated_by = ?
      WHERE id = ?
    `).run(
      despues.sku, despues.descripcion, despues.marca,
      despues.precio, despues.moneda, despues.updated_by, antes.id
    );

    auditarCambios(db, 'catalogo_productos', antes.id, antes, despues, req.session.usuario.id);

    const producto = db.prepare('SELECT * FROM catalogo_productos WHERE id = ?').get(antes.id);
    res.json(producto);
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'El SKU ya está en uso' });
    }
    throw err;
  }
});

router.delete('/:id', requireAuth, requireCapacidad('catalogo:editar'), (req, res) => {
  const db = getDb();
  const producto = db.prepare('SELECT * FROM catalogo_productos WHERE id = ?').get(req.params.id);

  if (!producto) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }

  db.prepare('UPDATE catalogo_productos SET activo = 0, updated_at = datetime("now","localtime") WHERE id = ?')
    .run(producto.id);

  auditarCambios(db, 'catalogo_productos', producto.id, { activo: 1 }, { activo: 0 }, req.session.usuario.id);
  res.json({ message: 'Producto desactivado' });
});

module.exports = router;
