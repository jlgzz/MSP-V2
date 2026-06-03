const express = require('express');
const bcrypt = require('bcrypt');
const { getDb } = require('../db/database');
const { requireAuth } = require('../utils/permisos');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email?.trim() || !password?.trim()) {
      return res.status(400).json({ error: 'Email y contraseña son requeridos' });
    }

    const db = getDb();
    const usuario = db.prepare('SELECT * FROM usuarios WHERE email = ? AND activo = 1')
      .get(email.trim().toLowerCase());

    if (!usuario) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const validPassword = await bcrypt.compare(password, usuario.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    req.session.usuario = {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol
    };

    res.json({
      usuario: req.session.usuario,
      message: 'Login exitoso'
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Error al cerrar sesión' });
    }
    res.json({ message: 'Sesión cerrada' });
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ usuario: req.session.usuario });
});

router.put('/password', requireAuth, async (req, res, next) => {
  try {
    const { passwordActual, passwordNueva } = req.body;

    if (!passwordActual || !passwordNueva) {
      return res.status(400).json({ error: 'Contraseña actual y nueva son requeridas' });
    }

    if (passwordNueva.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
    }

    const db = getDb();
    const usuario = db.prepare('SELECT password_hash FROM usuarios WHERE id = ?')
      .get(req.session.usuario.id);

    const validPassword = await bcrypt.compare(passwordActual, usuario.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Contraseña actual incorrecta' });
    }

    const hash = await bcrypt.hash(passwordNueva, 10);
    db.prepare('UPDATE usuarios SET password_hash = ?, updated_at = datetime("now","localtime") WHERE id = ?')
      .run(hash, req.session.usuario.id);

    res.json({ message: 'Contraseña actualizada' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
