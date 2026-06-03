-- =============================================================
-- MSP v2 — Schema de Base de Datos
-- SQLite con better-sqlite3 (síncrono)
-- =============================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA cache_size = -64000; -- 64MB cache

-- -------------------------------------------------------------
-- USUARIOS
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE,
  password_hash TEXT    NOT NULL,
  rol           TEXT    NOT NULL CHECK (rol IN ('vendedor','almacen','administracion','gerencia','soporte')),
  activo        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- -------------------------------------------------------------
-- CLIENTES
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clientes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT    NOT NULL,
  rfc           TEXT    UNIQUE,
  dias_credito  INTEGER NOT NULL DEFAULT 0,
  direccion     TEXT,
  pdf_csf       TEXT,
  notas         TEXT,
  activo        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- -------------------------------------------------------------
-- CATÁLOGO DE PRODUCTOS
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalogo_productos (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  sku             TEXT    NOT NULL UNIQUE,
  descripcion     TEXT    NOT NULL,
  marca           TEXT    NOT NULL CHECK (marca IN ('SMC','Phoenix Contact','Balluff','Rittal','Prevost','Otro')),
  precio          REAL    NOT NULL DEFAULT 0,
  moneda          TEXT    NOT NULL DEFAULT 'MXN' CHECK (moneda IN ('MXN','USD')),
  activo          INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at      TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_by      INTEGER REFERENCES usuarios(id)
);

-- -------------------------------------------------------------
-- ÓRDENES DE COMPRA
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ordenes_compra (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  folio_rq3       TEXT    NOT NULL UNIQUE,
  folio_cliente   TEXT    NOT NULL,
  cliente_id      INTEGER NOT NULL REFERENCES clientes(id),
  vendedor_id     INTEGER NOT NULL REFERENCES usuarios(id),
  pdf_oc          TEXT    NOT NULL,
  notas           TEXT,
  congelada       INTEGER NOT NULL DEFAULT 0,
  congelada_por   INTEGER REFERENCES usuarios(id),
  congelada_at    TEXT,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at      TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- -------------------------------------------------------------
-- ARCHIVOS DE OC (OC principal + extras)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS oc_archivos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  oc_id       INTEGER NOT NULL REFERENCES ordenes_compra(id) ON DELETE CASCADE,
  tipo        TEXT    NOT NULL CHECK (tipo IN ('oc','extra')),
  nombre      TEXT    NOT NULL,
  ruta        TEXT    NOT NULL,
  subido_por  INTEGER NOT NULL REFERENCES usuarios(id),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- -------------------------------------------------------------
-- ÍTEMS DE OC
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS items_oc (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  oc_id                 INTEGER NOT NULL REFERENCES ordenes_compra(id) ON DELETE CASCADE,
  producto_id           INTEGER REFERENCES catalogo_productos(id),
  sku                   TEXT    NOT NULL,
  descripcion           TEXT    NOT NULL,
  marca                 TEXT    NOT NULL CHECK (marca IN ('SMC','Phoenix Contact','Balluff','Rittal','Prevost','Otro')),
  cantidad_solicitada   INTEGER NOT NULL CHECK (cantidad_solicitada >= 1),
  cantidad_comprada     INTEGER,
  precio                REAL    NOT NULL,
  moneda                TEXT    NOT NULL DEFAULT 'MXN' CHECK (moneda IN ('MXN','USD')),
  flete                 TEXT    NOT NULL DEFAULT 'normal' CHECK (flete IN ('normal','aereo','express')),
  folio_proveedor       TEXT,
  fecha_estimada_llegada TEXT,
  fecha_recepcion       TEXT,
  estatus_pedido        TEXT,
  folio_corte           TEXT,
  estatus               TEXT    NOT NULL DEFAULT 'capturado' CHECK (estatus IN (
                          'capturado',
                          'pedido_a_proveedor',
                          'pedido',
                          'recibido_en_msp',
                          'orden_de_facturacion',
                          'facturado',
                          'programado_para_entrega',
                          'entregado',
                          'en_cobranza'
                        )),
  created_at            TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at            TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- -------------------------------------------------------------
-- NOTAS RÁPIDAS (catálogo editable)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notas_rapidas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre      TEXT    NOT NULL UNIQUE,
  activo      INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- -------------------------------------------------------------
-- RELACIÓN ÍTEM - NOTAS RÁPIDAS (muchos a muchos)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS item_notas (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id         INTEGER NOT NULL REFERENCES items_oc(id) ON DELETE CASCADE,
  nota_rapida_id  INTEGER NOT NULL REFERENCES notas_rapidas(id) ON DELETE CASCADE,
  UNIQUE(item_id, nota_rapida_id)
);

-- -------------------------------------------------------------
-- CORTES DE PEDIDOS
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cortes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  folio         TEXT    NOT NULL UNIQUE,
  ejecutado_por INTEGER NOT NULL REFERENCES usuarios(id),
  csv_ruta      TEXT,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS corte_items (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  corte_id          INTEGER NOT NULL REFERENCES cortes(id) ON DELETE CASCADE,
  item_id           INTEGER NOT NULL REFERENCES items_oc(id),
  oc_folio_rq3      TEXT    NOT NULL,
  oc_folio_cliente  TEXT    NOT NULL,
  sku               TEXT    NOT NULL,
  descripcion       TEXT    NOT NULL,
  marca             TEXT    NOT NULL,
  cantidad          INTEGER NOT NULL,
  flete             TEXT    NOT NULL,
  stock_disponible  INTEGER NOT NULL DEFAULT 0
);

-- -------------------------------------------------------------
-- STOCK LOCAL
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stock_local (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  sku           TEXT    NOT NULL UNIQUE,
  cantidad      INTEGER NOT NULL DEFAULT 0,
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS stock_cargas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  cargado_por INTEGER NOT NULL REFERENCES usuarios(id),
  archivo     TEXT    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- -------------------------------------------------------------
-- COMENTARIOS / TICKETS
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS comentarios (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  oc_id         INTEGER REFERENCES ordenes_compra(id) ON DELETE CASCADE,
  item_id       INTEGER REFERENCES items_oc(id) ON DELETE CASCADE,
  parent_id     INTEGER REFERENCES comentarios(id),
  autor_id      INTEGER NOT NULL REFERENCES usuarios(id),
  tipo          TEXT    NOT NULL CHECK (tipo IN (
                  'error_num_parte',
                  'cantidad_incorrecta',
                  'problema_proveedor',
                  'consulta_general',
                  'congelar'
                )),
  contenido     TEXT    NOT NULL,
  es_bloqueante INTEGER NOT NULL DEFAULT 0,
  estatus       TEXT    NOT NULL DEFAULT 'abierto' CHECK (estatus IN ('abierto','en_revision','cerrado')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  CHECK (oc_id IS NOT NULL OR item_id IS NOT NULL)
);

-- -------------------------------------------------------------
-- AUDITORÍA
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS auditoria (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  tabla           TEXT    NOT NULL,
  registro_id     INTEGER NOT NULL,
  campo           TEXT    NOT NULL,
  valor_anterior  TEXT,
  valor_nuevo     TEXT,
  usuario_id      INTEGER NOT NULL REFERENCES usuarios(id),
  created_at      TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- -------------------------------------------------------------
-- NOTIFICACIONES
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notificaciones (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id    INTEGER NOT NULL REFERENCES usuarios(id),
  tipo          TEXT    NOT NULL,
  referencia_id INTEGER,
  mensaje       TEXT    NOT NULL,
  leida         INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- -------------------------------------------------------------
-- ÍNDICES
-- -------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_items_oc_oc_id       ON items_oc(oc_id);
CREATE INDEX IF NOT EXISTS idx_items_oc_estatus     ON items_oc(estatus);
CREATE INDEX IF NOT EXISTS idx_items_oc_sku         ON items_oc(sku);
CREATE INDEX IF NOT EXISTS idx_items_oc_folio_corte ON items_oc(folio_corte);
CREATE INDEX IF NOT EXISTS idx_oc_cliente           ON ordenes_compra(cliente_id);
CREATE INDEX IF NOT EXISTS idx_oc_vendedor          ON ordenes_compra(vendedor_id);
CREATE INDEX IF NOT EXISTS idx_oc_folio_rq3         ON ordenes_compra(folio_rq3);
CREATE INDEX IF NOT EXISTS idx_oc_folio_cliente     ON ordenes_compra(folio_cliente);
CREATE INDEX IF NOT EXISTS idx_oc_congelada         ON ordenes_compra(congelada);
CREATE INDEX IF NOT EXISTS idx_comentarios_oc       ON comentarios(oc_id);
CREATE INDEX IF NOT EXISTS idx_comentarios_item     ON comentarios(item_id);
CREATE INDEX IF NOT EXISTS idx_stock_sku            ON stock_local(sku);
CREATE INDEX IF NOT EXISTS idx_auditoria_tabla      ON auditoria(tabla, registro_id);
CREATE INDEX IF NOT EXISTS idx_catalogo_sku         ON catalogo_productos(sku);
