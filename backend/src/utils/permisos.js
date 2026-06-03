const PERMISOS_POR_ROL = {
  soporte: ['*'],
  gerencia: [
    'oc:ver', 'oc:crear', 'oc:editar',
    'item:ver', 'item:editar',
    'cliente:ver', 'cliente:crear', 'cliente:editar',
    'catalogo:ver', 'catalogo:crear', 'catalogo:editar',
    'stock:ver',
    'corte:ver',
    'usuario:ver',
    'auditoria:ver',
    'comentario:ver', 'comentario:crear'
  ],
  administracion: [
    'oc:ver', 'oc:crear', 'oc:editar',
    'item:ver', 'item:editar',
    'cliente:ver', 'cliente:crear', 'cliente:editar',
    'catalogo:ver',
    'stock:ver',
    'corte:ver',
    'facturacion:ver', 'facturacion:crear',
    'reparto:ver', 'reparto:crear',
    'cobranza:ver', 'cobranza:crear',
    'comentario:ver', 'comentario:crear', 'comentario:cerrar'
  ],
  almacen: [
    'oc:ver',
    'item:ver', 'item:editar',
    'cliente:ver',
    'catalogo:ver',
    'stock:ver', 'stock:cargar',
    'corte:ver', 'corte:crear',
    'comentario:ver', 'comentario:crear'
  ],
  vendedor: [
    'oc:ver', 'oc:crear',
    'item:ver',
    'cliente:ver', 'cliente:crear', 'cliente:editar',
    'catalogo:ver', 'catalogo:crear',
    'comentario:ver', 'comentario:crear'
  ]
};

function puedeHacer(rol, capacidad) {
  const permisos = PERMISOS_POR_ROL[rol];
  if (!permisos) return false;
  if (permisos.includes('*')) return true;
  return permisos.includes(capacidad);
}

function requireCapacidad(capacidad) {
  return (req, res, next) => {
    const usuario = req.session?.usuario;
    if (!usuario) {
      return res.status(401).json({ error: 'No autenticado' });
    }

    if (!puedeHacer(usuario.rol, capacidad)) {
      return res.status(403).json({ error: 'Sin permiso para realizar esta acción' });
    }

    next();
  };
}

function requireAuth(req, res, next) {
  if (!req.session?.usuario) {
    return res.status(401).json({ error: 'No autenticado' });
  }
  next();
}

module.exports = {
  puedeHacer,
  requireCapacidad,
  requireAuth,
  PERMISOS_POR_ROL
};
