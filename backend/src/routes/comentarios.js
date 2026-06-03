const express = require('express');
const { getDb, auditarCambios } = require('../db/database');
const { requireAuth, requireCapacidad } = require('../utils/permisos');

const router = express.Router();

router.get('/', requireAuth, requireCapacidad('comentario:ver'), (req, res) => {
  const db = getDb();
  const { oc_id, item_id, estatus, tipo } = req.query;

  let sql = `
    SELECT c.*,
           u.nombre AS autor_nombre,
           oc.folio_rq3,
           oc.folio_cliente
    FROM comentarios c
    JOIN usuarios u ON u.id = c.autor_id
    LEFT JOIN ordenes_compra oc ON oc.id = c.oc_id
    WHERE 1=1
  `;
  const params = [];

  if (oc_id) {
    sql += ' AND c.oc_id = ?';
    params.push(oc_id);
  }

  if (item_id) {
    sql += ' AND c.item_id = ?';
    params.push(item_id);
  }

  if (estatus) {
    sql += ' AND c.estatus = ?';
    params.push(estatus);
  }

  if (tipo) {
    sql += ' AND c.tipo = ?';
    params.push(tipo);
  }

  sql += ' ORDER BY c.created_at DESC';
  const comentarios = db.prepare(sql).all(...params);

  res.json(comentarios);
});

router.get('/:id', requireAuth, requireCapacidad('comentario:ver'), (req, res) => {
  const db = getDb();
  const comentario = db.prepare(`
    SELECT c.*,
           u.nombre AS autor_nombre,
           oc.folio_rq3,
           oc.folio_cliente
    FROM comentarios c
    JOIN usuarios u ON u.id = c.autor_id
    LEFT JOIN ordenes_compra oc ON oc.id = c.oc_id
    WHERE c.id = ?
  `).get(req.params.id);

  if (!comentario) {
    return res.status(404).json({ error: 'Comentario no encontrado' });
  }

  const respuestas = db.prepare(`
    SELECT c.*, u.nombre AS autor_nombre
    FROM comentarios c
    JOIN usuarios u ON u.id = c.autor_id
    WHERE c.parent_id = ?
    ORDER BY c.created_at
  `).all(comentario.id);

  comentario.respuestas = respuestas;
  res.json(comentario);
});

router.post('/', requireAuth, requireCapacidad('comentario:crear'), (req, res) => {
  const { oc_id, item_id, parent_id, tipo, contenido, es_bloqueante = 0, congelar = false } = req.body;

  if (!contenido?.trim()) {
    return res.status(400).json({ error: 'Contenido es obligatorio' });
  }

  if (!oc_id && !item_id) {
    return res.status(400).json({ error: 'Debe asociar el comentario a una OC o item' });
  }

  const tiposValidos = ['error_num_parte', 'cantidad_incorrecta', 'problema_proveedor', 'consulta_general', 'congelar'];
  const tipoFinal = congelar ? 'congelar' : tipo;

  if (!tipoFinal || !tiposValidos.includes(tipoFinal)) {
    return res.status(400).json({ error: 'Tipo de comentario inválido' });
  }

  const db = getDb();

  if (oc_id) {
    const oc = db.prepare('SELECT id FROM ordenes_compra WHERE id = ?').get(oc_id);
    if (!oc) {
      return res.status(404).json({ error: 'Orden no encontrada' });
    }
  }

  if (item_id) {
    const item = db.prepare('SELECT id, oc_id FROM items_oc WHERE id = ?').get(item_id);
    if (!item) {
      return res.status(404).json({ error: 'Item no encontrado' });
    }
  }

  const crearComentario = db.transaction(() => {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO comentarios (oc_id, item_id, parent_id, autor_id, tipo, contenido, es_bloqueante)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      oc_id || null,
      item_id || null,
      parent_id || null,
      req.session.usuario.id,
      tipoFinal,
      contenido.trim(),
      es_bloqueante ? 1 : 0
    );

    if (congelar && oc_id) {
      db.prepare(`
        UPDATE ordenes_compra
        SET congelada = 1,
            congelada_por = ?,
            congelada_at = datetime('now','localtime'),
            updated_at = datetime('now','localtime')
        WHERE id = ?
      `).run(req.session.usuario.id, oc_id);
    }

    return lastInsertRowid;
  });

  const comentarioId = crearComentario();

  const comentario = db.prepare(`
    SELECT c.*, u.nombre AS autor_nombre
    FROM comentarios c
    JOIN usuarios u ON u.id = c.autor_id
    WHERE c.id = ?
  `).get(comentarioId);

  res.status(201).json(comentario);
});

router.put('/:id', requireAuth, requireCapacidad('comentario:cerrar'), (req, res) => {
  const db = getDb();
  const antes = db.prepare('SELECT * FROM comentarios WHERE id = ?').get(req.params.id);

  if (!antes) {
    return res.status(404).json({ error: 'Comentario no encontrado' });
  }

  const { estatus } = req.body;
  const estatusValidos = ['abierto', 'en_revision', 'cerrado'];

  if (!estatus || !estatusValidos.includes(estatus)) {
    return res.status(400).json({ error: 'Estatus inválido' });
  }

  const despues = { estatus };

  db.prepare(`
    UPDATE comentarios
    SET estatus = ?, updated_at = datetime('now','localtime')
    WHERE id = ?
  `).run(estatus, antes.id);

  auditarCambios(db, 'comentarios', antes.id, antes, despues, req.session.usuario.id);

  const comentario = db.prepare(`
    SELECT c.*, u.nombre AS autor_nombre
    FROM comentarios c
    JOIN usuarios u ON u.id = c.autor_id
    WHERE c.id = ?
  `).get(antes.id);

  res.json(comentario);
});

module.exports = router;
