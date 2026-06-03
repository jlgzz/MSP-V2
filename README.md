# MSP v2 - Sistema de Gestión de Órdenes de Compra

Sistema web para gestionar el flujo completo de órdenes de compra, desde la captura inicial hasta la entrega al cliente.

## Características

### Para Vendedores
- **Carga de Órdenes**: Captura OCs con doble folio (cliente + RQ3 automático), cliente inline, items y archivos
- **Seguimiento**: Vista de todas sus OCs con estatus de items, comentarios y opción de congelar
- **Gestión de Clientes**: Crear y editar clientes directamente desde la captura de OC

### Para Almacén
- **Dashboard de Pedidos**: Tabla completa con 13 columnas de información de items
- **Resumen por SKU**: Panel lateral con agrupación de cantidades pendientes
- **Corte de Pedidos**: Generación de CSV con items procesados
- **Stock Local**: Carga masiva desde Excel y gestión de inventario

### Características Generales
- Autenticación con roles (vendedor, almacen, administracion, gerencia, soporte)
- Auditoría completa de cambios
- Permisos granulares por rol
- CSVs con BOM UTF-8 para compatibilidad con Excel
- Sistema de comentarios con opción de congelar OCs
- Doble folio: manual (cliente) + automático (RQ3-00001)

## Stack Tecnológico

### Backend
- **Node.js** + **Express**
- **SQLite** con better-sqlite3 (síncrono)
- **bcrypt** para contraseñas
- **multer** para uploads
- **xlsx** para procesamiento de Excel

### Frontend
- **React 18** con Vite
- **React Router** para navegación
- CSS puro con variables personalizadas
- API client con fetch nativo

## Instalación

### Requisitos
- Node.js 20+
- npm 10+

### Backend

```bash
cd backend
npm install
npm run seed  # Crea datos de prueba
npm run dev   # Inicia en http://localhost:3000
```

### Frontend

```bash
cd frontend
npm install
npm run dev   # Inicia en http://localhost:5173
```

## Usuarios de Prueba

Después de ejecutar `npm run seed`, estos usuarios están disponibles:

| Email | Contraseña | Rol |
|-------|-----------|-----|
| soporte@msp.com | soporte123 | Soporte (acceso total) |
| gerente@msp.com | gerente123 | Gerencia |
| admin@msp.com | admin123 | Administración |
| almacen@msp.com | almacen123 | Almacén |
| vendedor1@msp.com | vendedor123 | Vendedor |
| vendedor2@msp.com | vendedor123 | Vendedor |

## Estructura del Proyecto

```
MSP-V2/
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   ├── database.js      # Conexión y utilidades DB
│   │   │   ├── schema.sql       # Esquema completo
│   │   │   └── seed.js          # Datos de prueba
│   │   ├── routes/              # Rutas API
│   │   │   ├── auth.js
│   │   │   ├── usuarios.js
│   │   │   ├── clientes.js
│   │   │   ├── catalogo.js
│   │   │   ├── ordenes.js
│   │   │   ├── items.js
│   │   │   ├── cortes.js
│   │   │   ├── stock.js
│   │   │   ├── comentarios.js
│   │   │   └── notasRapidas.js
│   │   ├── middleware/
│   │   │   └── upload.js        # Configuración multer
│   │   └── utils/
│   │       ├── folios.js        # Generadores de folios
│   │       └── permisos.js      # Sistema de permisos
│   ├── uploads/                 # Archivos subidos
│   ├── exports/                 # CSVs de cortes
│   └── server.js                # Entry point
│
└── frontend/
    ├── src/
    │   ├── components/
    │   │   └── Layout.jsx       # Layout principal
    │   ├── pages/
    │   │   ├── Login.jsx
    │   │   ├── Dashboard.jsx
    │   │   ├── OrdenesNueva.jsx
    │   │   ├── OrdenesList.jsx
    │   │   ├── OrdenesDetalle.jsx
    │   │   ├── AlmacenDashboard.jsx
    │   │   ├── Stock.jsx
    │   │   ├── Clientes.jsx
    │   │   ├── Catalogo.jsx
    │   │   ├── Usuarios.jsx
    │   │   └── NotFound.jsx
    │   ├── api.js               # Cliente API
    │   ├── App.jsx              # Router y auth
    │   ├── main.jsx             # Entry point
    │   └── index.css            # Estilos globales
    └── vite.config.js
```

## API Endpoints

### Autenticación
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Usuario actual
- `PUT /api/auth/password` - Cambiar contraseña

### Clientes
- `GET /api/clientes` - Listar (con filtros: q, activo)
- `GET /api/clientes/:id` - Obtener uno
- `POST /api/clientes` - Crear (con CSF)
- `PUT /api/clientes/:id` - Actualizar
- `DELETE /api/clientes/:id` - Desactivar

### Catálogo
- `GET /api/catalogo` - Listar (con filtros: q, marca, activo)
- `GET /api/catalogo/:id` - Obtener uno
- `GET /api/catalogo/sku/:sku` - Buscar por SKU
- `POST /api/catalogo` - Crear
- `PUT /api/catalogo/:id` - Actualizar
- `DELETE /api/catalogo/:id` - Desactivar

### Órdenes de Compra
- `GET /api/ordenes` - Listar (con filtros: cliente_id, vendedor_id, estatus_item, q, desde, hasta, congelada)
- `GET /api/ordenes/:id` - Obtener con detalle completo
- `POST /api/ordenes` - Crear (con items y archivos)
- `PUT /api/ordenes/:id` - Actualizar notas
- `PUT /api/ordenes/:id/congelar` - Toggle congelar
- `POST /api/ordenes/:id/archivos` - Agregar archivos extras
- `DELETE /api/ordenes/:id/archivos/:archivoId` - Eliminar archivo
- `PUT /api/ordenes/:id/archivo-oc` - Reemplazar PDF principal

### Items
- `GET /api/items` - Listar (con filtros: estatus, marca, flete, oc_id, folio_rq3, folio_cliente, q, desde, hasta, con_folio_corte, congelada)
- `GET /api/items/resumen-sku` - Resumen agrupado por SKU
- `GET /api/items/:id` - Obtener uno
- `PUT /api/items/:id` - Actualizar (cantidad_comprada, folio_proveedor, fecha_estimada_llegada, fecha_recepcion, estatus, estatus_pedido, notas_rapidas)
- `POST /api/items/:id/notas` - Actualizar notas rápidas

### Cortes
- `GET /api/cortes` - Listar todos
- `GET /api/cortes/preview` - Vista previa de items a cortar
- `POST /api/cortes` - Ejecutar corte (genera CSV)
- `GET /api/cortes/:id` - Obtener detalle
- `GET /api/cortes/:id/csv` - Descargar CSV

### Stock
- `GET /api/stock` - Listar (con filtro: q)
- `GET /api/stock/historial` - Historial de cargas
- `POST /api/stock/cargar` - Cargar desde Excel
- `PUT /api/stock/:sku` - Actualizar cantidad

### Comentarios
- `GET /api/comentarios` - Listar (con filtros: oc_id, item_id, estatus, tipo)
- `GET /api/comentarios/:id` - Obtener con respuestas
- `POST /api/comentarios` - Crear (con opción congelar)
- `PUT /api/comentarios/:id` - Actualizar estatus

### Notas Rápidas
- `GET /api/notas-rapidas` - Listar
- `POST /api/notas-rapidas` - Crear
- `PUT /api/notas-rapidas/:id` - Actualizar
- `DELETE /api/notas-rapidas/:id` - Desactivar

### Usuarios
- `GET /api/usuarios` - Listar (con filtros: rol, activo)
- `GET /api/usuarios/:id` - Obtener uno
- `POST /api/usuarios` - Crear
- `PUT /api/usuarios/:id` - Actualizar
- `PUT /api/usuarios/:id/password` - Cambiar contraseña

## Flujo de Estatus de Items

```
capturado
    ↓ (Almacén ejecuta corte)
pedido_a_proveedor
    ↓ (Almacén asigna folio proveedor)
pedido
    ↓ (Almacén registra recepción física)
recibido_en_msp
    ↓ (Almacén genera orden de facturación)
orden_de_facturacion
    ↓ (Admin asocia CFDI)
facturado
    ↓ (Admin asigna a hoja de reparto)
programado_para_entrega
    ↓ (Admin confirma entrega)
entregado
    ↓ (Admin programa cobro)
en_cobranza
```

**Nota**: Los items en OCs congeladas no pueden avanzar de estatus.

## Características de Seguridad

- Contraseñas hasheadas con bcrypt (10 rounds)
- Sesiones con express-session
- Validación de permisos por rol en cada endpoint
- Protección contra SQL injection (prepared statements)
- Validación de tipos de archivo en uploads
- Límites de tamaño en uploads (10MB OC, 5MB CSF/Stock)
- Auditoría completa de cambios en tablas críticas

## Mejores Prácticas Implementadas

### Backend
- **Transacciones**: Uso de `db.transaction()` para operaciones que modifican múltiples tablas
- **Auditoría**: Función `auditarCambios()` registra todos los cambios
- **Manejo de errores**: Middleware centralizado de errores
- **Limpieza de recursos**: Cierre graceful de DB en SIGTERM/SIGINT
- **Cache de SQLite**: 64MB para mejor rendimiento
- **WAL mode**: Para mejor concurrencia

### Frontend
- **API client centralizado**: Un solo archivo `api.js` con todas las llamadas
- **Manejo de errores**: Try/catch en todas las operaciones async
- **Loading states**: Spinners durante cargas
- **Empty states**: Mensajes claros cuando no hay datos
- **Validación de formularios**: HTML5 + validación custom
- **Modales reutilizables**: Componentes consistentes

## Desarrollo

### Backend
```bash
npm run dev    # Desarrollo con --watch
npm start      # Producción
npm run seed   # Cargar datos de prueba
```

### Frontend
```bash
npm run dev     # Desarrollo en http://localhost:5173
npm run build   # Build de producción
npm run preview # Preview del build
```

## Configuración

### Variables de Entorno (Backend)

Crear archivo `.env` en `backend/`:

```env
PORT=3000
NODE_ENV=development
SESSION_SECRET=tu-secret-aqui
DB_PATH=./msp.db
FRONTEND_URL=http://localhost:5173
```

## Licencia

Propietario - MSP

## Contacto

Para soporte o preguntas, contactar al equipo de desarrollo.
