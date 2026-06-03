const express = require('express');
const { getDb } = require('../db/database');
const { requireAuth, requireCapacidad } = require('../utils/permisos');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const db = getDb();
  const { activo } = req.query;

  let sql = 'SELECT * FROM notas_rapidas WHERE 1=1';
  const params = [];

  if (activo !== undefined) {
    sql += ' AND activo = ?';
    params.push(activo === '0' ? 0 : 1);
  } else {
    sql += ' AND activo = 1';
  }

  sql += ' ORDER BY nombre';
  res.json(db.prepare(sql).all(...params));
});

router.post('/', requireAuth, requireCapacidad('catalogo:editar'), (req, res) => {
  const { nombre } = req.body;

  if (!nombre?.trim()) {
    return res.status(400).json({ error: 'Nombre es obligatorio' });
  }

  const db = getDb();

  try {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO notas_rapidas (nombre) VALUES (?)
    `).run(nombre.trim());

    const nota = db.prepare('SELECT * FROM notas_rapidas WHERE id = ?').get(lastInsertRowid);
    res.status(201).json(nota);
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Ya existe una nota con ese nombre' });
    }
    throw err;
  }
});

router.put('/:id', requireAuth, requireCapacidad('catalogo:editar'), (req, res) => {
  const db = getDb();
  const nota = db.prepare('SELECT * FROM notas_rapidas WHERE id = ?').get(req.params.id);

  if (!nota) {
    return res.status(404).json({ error: 'Nota no encontrada' });
  }

  const { nombre, activo } = req.body;

  if (nombre !== undefined) {
    try {
      db.prepare('UPDATE notas_rapidas SET nombre = ? WHERE id = ?')
        .run(nombre.trim(), nota.id);
    } catch (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(409).json({ error: 'Ya existe una nota con ese nombre' });
      }
      throw err;
    }
  }

  if (activo !== undefined) {
    db.prepare('UPDATE notas_rapidas SET activo = ? WHERE id = ?')
      .run(activo ? 1 : 0, nota.id);
  }

  const actualizada = db.prepare('SELECT * FROM notas_rapidas WHERE id = ?').get(nota.id);
  res.json(actualizada);
});

router.delete('/:id', requireAuth, requireCapacidad('catalogo:editar'), (req, res) => {
  const db = getDb();
  const nota = db.prepare('SELECT * FROM notas_rapidas WHERE id = ?').get(req.params.id);

  if (!nota) {
    return res.status(404).json({ error: 'Nota no encontrada' });
  }

  db.prepare('UPDATE notas_rapidas SET activo = 0 WHERE id = ?').run(nota.id);
  res.json({ message: 'Nota desactivada' });
});

module.exports = router;
