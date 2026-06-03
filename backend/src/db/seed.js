require('dotenv').config();
const bcrypt = require('bcrypt');
const { initDb, getDb, closeDb } = require('./database');

async function seed() {
  console.log('Inicializando base de datos...');
  initDb(process.env.DB_PATH || './msp.db');

  const db = getDb();

  console.log('Creando usuarios de prueba...');

  const usuarios = [
    { nombre: 'Admin Soporte', email: 'soporte@msp.com', password: 'soporte123', rol: 'soporte' },
    { nombre: 'Gerente General', email: 'gerente@msp.com', password: 'gerente123', rol: 'gerencia' },
    { nombre: 'Ana Administración', email: 'admin@msp.com', password: 'admin123', rol: 'administracion' },
    { nombre: 'Carlos Almacén', email: 'almacen@msp.com', password: 'almacen123', rol: 'almacen' },
    { nombre: 'Vendedor Uno', email: 'vendedor1@msp.com', password: 'vendedor123', rol: 'vendedor' },
    { nombre: 'Vendedor Dos', email: 'vendedor2@msp.com', password: 'vendedor123', rol: 'vendedor' }
  ];

  const insertUsuario = db.prepare(`
    INSERT OR IGNORE INTO usuarios (nombre, email, password_hash, rol)
    VALUES (?, ?, ?, ?)
  `);

  for (const u of usuarios) {
    const hash = await bcrypt.hash(u.password, 10);
    insertUsuario.run(u.nombre, u.email, hash, u.rol);
    console.log(`  ✓ ${u.email} (${u.rol})`);
  }

  console.log('\nCreando clientes de prueba...');

  const clientes = [
    { nombre: 'Industrias ABC SA de CV', rfc: 'IAB200101ABC', dias_credito: 30, direccion: 'Av. Industrial 123, Monterrey NL' },
    { nombre: 'Manufacturas del Norte', rfc: 'MDN180515XYZ', dias_credito: 15, direccion: 'Blvd. Manufactura 456, Saltillo Coah' },
    { nombre: 'Tecnología Industrial MTY', rfc: 'TIM190320DEF', dias_credito: 0, direccion: 'Calle Tech 789, Monterrey NL' },
    { nombre: 'Servicios Mecánicos SA', rfc: 'SME170810GHI', dias_credito: 45, direccion: 'Av. Mecánica 321, Apodaca NL' }
  ];

  const insertCliente = db.prepare(`
    INSERT OR IGNORE INTO clientes (nombre, rfc, dias_credito, direccion)
    VALUES (?, ?, ?, ?)
  `);

  for (const c of clientes) {
    insertCliente.run(c.nombre, c.rfc, c.dias_credito, c.direccion);
    console.log(`  ✓ ${c.nombre}`);
  }

  console.log('\nCreando catálogo de productos...');

  const productos = [
    { sku: 'SMC-CQ2B32-50D', descripcion: 'Cilindro compacto CQ2B 32x50mm doble acción', marca: 'SMC', precio: 1250.00 },
    { sku: 'SMC-SY5120-5LZD-02', descripcion: 'Válvula solenoide SY5120 24VDC', marca: 'SMC', precio: 890.50 },
    { sku: 'PC-2908992', descripcion: 'Terminal block PT 2.5 QUATTRO', marca: 'Phoenix Contact', precio: 45.00 },
    { sku: 'PC-2967015', descripcion: 'Relé PLC-RSC-24DC/21', marca: 'Phoenix Contact', precio: 320.00 },
    { sku: 'BL-BES-M12MI-PS40AC', descripcion: 'Sensor inductivo BES M12 4mm', marca: 'Balluff', precio: 1580.00 },
    { sku: 'RT-SK2201', descripcion: 'Gabinete de pared SK 400x600x210mm', marca: 'Rittal', precio: 4500.00 },
    { sku: 'PR-10101', descripcion: 'Conexión rápida neumática 1/4"', marca: 'Prevost', precio: 85.00 }
  ];

  const insertProducto = db.prepare(`
    INSERT OR IGNORE INTO catalogo_productos (sku, descripcion, marca, precio)
    VALUES (?, ?, ?, ?)
  `);

  for (const p of productos) {
    insertProducto.run(p.sku, p.descripcion, p.marca, p.precio);
    console.log(`  ✓ ${p.sku}`);
  }

  console.log('\nCreando notas rápidas...');

  const notas = [
    'Importación',
    'Fabricación local',
    'Reabasto',
    'Urgente',
    'Cliente prioritario',
    'Requiere certificación'
  ];

  const insertNota = db.prepare(`
    INSERT OR IGNORE INTO notas_rapidas (nombre) VALUES (?)
  `);

  for (const n of notas) {
    insertNota.run(n);
    console.log(`  ✓ ${n}`);
  }

  console.log('\n✅ Seed completado exitosamente');
  closeDb();
}

seed().catch(err => {
  console.error('Error en seed:', err);
  closeDb();
  process.exit(1);
});
