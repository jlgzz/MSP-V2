const express = require('express');
const path = require('path');
const fs = require('fs');
const { getDb, auditarCambios } = require('../db/database');
const { requireAuth, requireCapacidad } = require('../utils/permisos');
const { uploadCSF, handleMulterError } = require('../middleware/upload');

const router = express.Router();

router.get('/', requireAuth, requireCapacidad('cliente:ver'), (req, res) => {
  const db = getDb();
  const { q, activo } = req.query;

  let sql = 'SELECT * FROM clientes WHERE 1=1';
  const params = [];

  if (activo !== undefined) {
    sql += ' AND activo = ?';
    params.push(activo === '0' ? 0 : 1);
  } else {
    sql += ' AND activo = 1';
  }

  if (q) {
    sql += ' AND (nombre LIKE ? OR rfc LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }

  sql += ' ORDER BY nombre';
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', requireAuth, requireCapacidad('cliente:ver'), (req, res) => {
  const db = getDb();
  const cliente = db.prepare('SELECT * FROM clientes WHERE id = ?').get(req.params.id);

  if (!cliente) {
    return res.status(404).json({ error: 'Cliente no encontrado' });
  }

  res.json(cliente);
});

router.post('/', requireAuth, requireCapacidad('cliente:crear'), uploadCSF.single('pdf_csf'), handleMulterError, (req, res) => {
  const { nombre, rfc, dias_credito = 0, direccion, notas } = req.body;

  if (!nombre?.trim()) {
    return res.status(400).json({ error: 'Nombre es obligatorio' });
  }

  const db = getDb();
  const pdf_csf = req.file ? `uploads/csf/${req.file.filename}` : null;

  try {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO clientes (nombre, rfc, dias_credito, direccion, pdf_csf, notas)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      nombre.trim(),
      rfc ? rfc.trim().toUpperCase() : null,
      parseInt(dias_credito, 10) || 0,
      direccion || null,
      pdf_csf,
      notas || null
    );

    const cliente = db.prepare('SELECT * FROM clientes WHERE id = ?').get(lastInsertRowid);
    res.status(201).json(cliente);
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'El RFC ya está registrado' });
    }
    throw err;
  }
});

router.put('/:id', requireAuth, requireCapacidad('cliente:editar'), uploadCSF.single('pdf_csf'), handleMulterError, (req, res) => {
  const db = getDb();
  const antes = db.prepare('SELECT * FROM clientes WHERE id = ?').get(req.params.id);

  if (!antes) {
    return res.status(404).json({ error: 'Cliente no encontrado' });
  }

  const { nombre, rfc, dias_credito, direccion, notas } = req.body;
  const pdf_csf = req.file ? `uploads/csf/${req.file.filename}` : antes.pdf_csf;

  const despues = {
    nombre: nombre?.trim() || antes.nombre,
    rfc: rfc ? rfc.trim().toUpperCase() : antes.rfc,
    dias_credito: dias_credito !== undefined ? parseInt(dias_credito, 10) : antes.dias_credito,
    direccion: direccion !== undefined ? (direccion || null) : antes.direccion,
    notas: notas !== undefined ? (notas || null) : antes.notas,
    pdf_csf
  };

  try {
    db.prepare(`
      UPDATE clientes
      SET nombre = ?, rfc = ?, dias_credito = ?, direccion = ?, notas = ?, pdf_csf = ?,
          updated_at = datetime('now','localtime')
      WHERE id = ?
    `).run(
      despues.nombre, despues.rfc, despues.dias_credito,
      despues.direccion, despues.notas, despues.pdf_csf, antes.id
    );

    auditarCambios(db, 'clientes', antes.id, antes, despues, req.session.usuario.id);

    if (req.file && antes.pdf_csf) {
      const oldPath = path.join(__dirname, '../../', antes.pdf_csf);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    const cliente = db.prepare('SELECT * FROM clientes WHERE id = ?').get(antes.id);
    res.json(cliente);
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'El RFC ya está en uso' });
    }
    throw err;
  }
});

router.delete('/:id', requireAuth, requireCapacidad('cliente:editar'), (req, res) => {
  const db = getDb();
  const cliente = db.prepare('SELECT * FROM clientes WHERE id = ?').get(req.params.id);

  if (!cliente) {
    return res.status(404).json({ error: 'Cliente no encontrado' });
  }

  db.prepare('UPDATE clientes SET activo = 0, updated_at = datetime("now","localtime") WHERE id = ?')
    .run(cliente.id);

  auditarCambios(db, 'clientes', cliente.id, { activo: 1 }, { activo: 0 }, req.session.usuario.id);
  res.json({ message: 'Cliente desactivado' });
});

module.exports = router;
