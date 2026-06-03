const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

let db = null;

function getDb() {
  if (!db) {
    throw new Error('Base de datos no inicializada. Llama initDb() primero.');
  }
  return db;
}

function initDb(dbPath) {
  if (db) {
    return db;
  }

  const resolvedPath = path.resolve(dbPath);
  console.log(`Inicializando base de datos en: ${resolvedPath}`);

  db = new Database(resolvedPath, {
    verbose: process.env.NODE_ENV === 'development' ? console.log : undefined
  });

  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('cache_size = -64000');

  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schema);

  console.log('Schema aplicado correctamente');

  return db;
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
    console.log('Conexión a base de datos cerrada');
  }
}

function auditarCambios(db, tabla, registroId, antes, despues, usuarioId) {
  const campos = new Set([...Object.keys(antes), ...Object.keys(despues)]);
  const cambios = [];

  for (const campo of campos) {
    const valorAnterior = antes[campo];
    const valorNuevo = despues[campo];

    if (JSON.stringify(valorAnterior) !== JSON.stringify(valorNuevo)) {
      cambios.push({
        tabla,
        registro_id: registroId,
        campo,
        valor_anterior: valorAnterior !== undefined ? String(valorAnterior) : null,
        valor_nuevo: valorNuevo !== undefined ? String(valorNuevo) : null,
        usuario_id: usuarioId
      });
    }
  }

  if (cambios.length > 0) {
    const stmt = db.prepare(`
      INSERT INTO auditoria (tabla, registro_id, campo, valor_anterior, valor_nuevo, usuario_id)
      VALUES (@tabla, @registro_id, @campo, @valor_anterior, @valor_nuevo, @usuario_id)
    `);

    const insertMany = db.transaction((cambios) => {
      for (const cambio of cambios) {
        stmt.run(cambio);
      }
    });

    insertMany(cambios);
  }

  return cambios.length;
}

module.exports = {
  getDb,
  initDb,
  closeDb,
  auditarCambios
};
