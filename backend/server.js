require('dotenv').config();

const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');

const { initDb, closeDb } = require('./src/db/database');

const app = express();
const PORT = process.env.PORT || 3000;

initDb(process.env.DB_PATH || './msp.db');

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000
  }
}));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/usuarios', require('./src/routes/usuarios'));
app.use('/api/clientes', require('./src/routes/clientes'));
app.use('/api/catalogo', require('./src/routes/catalogo'));
app.use('/api/ordenes', require('./src/routes/ordenes'));
app.use('/api/items', require('./src/routes/items'));
app.use('/api/cortes', require('./src/routes/cortes'));
app.use('/api/stock', require('./src/routes/stock'));
app.use('/api/comentarios', require('./src/routes/comentarios'));
app.use('/api/notas-rapidas', require('./src/routes/notasRapidas'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  if (err.code === 'SQLITE_CONSTRAINT') {
    return res.status(409).json({ error: 'Registro duplicado o restricción violada' });
  }
  
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'development' ? err.message : 'Error interno del servidor'
  });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor MSP v2 corriendo en http://localhost:${PORT}`);
  console.log(`Ambiente: ${process.env.NODE_ENV || 'development'}`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM recibido, cerrando servidor...');
  server.close(() => {
    closeDb();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT recibido, cerrando servidor...');
  server.close(() => {
    closeDb();
    process.exit(0);
  });
});

module.exports = app;
