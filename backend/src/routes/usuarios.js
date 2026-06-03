const express = require('express');
const bcrypt = require('bcrypt');
const { getDb, auditarCambios } = require('../db/database');
const { requireAuth, requireCapacidad } = require('../utils/permisos');

const router = express.Router();

router.get('/', requireAuth, requireCapacidad('usuario:ver'), (req, res) => {
  const db = getDb();
  const { rol, activo } = req.query;
  
  let sql = 'SELECT id, nombre, email, rol, activo, created_at, updated_at FROM usuarios WHERE 1=1';
  const params = [];

  if (rol) {
    sql += ' AND rol = ?';
    params.push(rol);
  }

  if (activo !== undefined) {
    sql += ' AND activo = ?';
    params.push(activo === '0' ? 0 : 1);
  } else {
    sql += ' AND activo = 1';
  }

  sql += ' ORDER BY nombre';
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', requireAuth, requireCapacidad('usuario:ver'), (req, res) => {
  const db = getDb();
  const usuario = db.prepare(
    'SELECT id, nombre, email, rol, activo, created_at, updated_at FROM usuarios WHERE id = ?'
  ).get(req.params.id);

  if (!usuario) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }

  res.json(usuario);
});

router.post('/', requireAuth, requireCapacidad('usuario:ver'), async (req, res, next) => {
  try {
    const { nombre, email, password, rol } = req.body;

    if (!nombre?.trim() || !email?.trim() || !password?.trim() || !rol) {
      return res.status(400).json({ error: 'Todos los campos son requeridos' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    const rolesValidos = ['vendedor', 'almacen', 'administracion', 'gerencia', 'soporte'];
    if (!rolesValidos.includes(rol)) {
      return res.status(400).json({ error: 'Rol inválido' });
    }

    const db = getDb();
    const hash = await bcrypt.hash(password, 10);

    try {
      const { lastInsertRowid } = db.prepare(`
        INSERT INTO usuarios (nombre, email, password_hash, rol)
        VALUES (?, ?, ?, ?)
      `).run(nombre.trim(), email.trim().toLowerCase(), hash, rol);

      const usuario = db.prepare(
        'SELECT id, nombre, email, rol, activo, created_at FROM usuarios WHERE id = ?'
      ).get(lastInsertRowid);

      res.status(201).json(usuario);
    } catch (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(409).json({ error: 'El email ya está registrado' });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requireCapacidad('usuario:ver'), async (req, res, next) => {
  try {
    const db = getDb();
    const antes = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.params.id);

    if (!antes) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const { nombre, email, rol, activo } = req.body;
    const despues = {
      nombre: nombre?.trim() || antes.nombre,
      email: email ? email.trim().toLowerCase() : antes.email,
      rol: rol || antes.rol,
      activo: activo !== undefined ? (activo ? 1 : 0) : antes.activo
    };

    try {
      db.prepare(`
        UPDATE usuarios
        SET nombre = ?, email = ?, rol = ?, activo = ?, updated_at = datetime('now','localtime')
        WHERE id = ?
      `).run(despues.nombre, despues.email, despues.rol, despues.activo, antes.id);

      auditarCambios(db, 'usuarios', antes.id, antes, despues, req.session.usuario.id);

      const usuario = db.prepare(
        'SELECT id, nombre, email, rol, activo, created_at, updated_at FROM usuarios WHERE id = ?'
      ).get(antes.id);

      res.json(usuario);
    } catch (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(409).json({ error: 'El email ya está en uso' });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

router.put('/:id/password', requireAuth, requireCapacidad('usuario:ver'), async (req, res, next) => {
  try {
    const { password } = req.body;

    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    const db = getDb();
    const usuario = db.prepare('SELECT id FROM usuarios WHERE id = ?').get(req.params.id);

    if (!usuario) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const hash = await bcrypt.hash(password, 10);
    db.prepare('UPDATE usuarios SET password_hash = ?, updated_at = datetime("now","localtime") WHERE id = ?')
      .run(hash, usuario.id);

    res.json({ message: 'Contraseña actualizada' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
