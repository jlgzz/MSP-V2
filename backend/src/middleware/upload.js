const multer = require('multer');
const path = require('path');
const fs = require('fs');

const UPLOADS_BASE = path.join(__dirname, '../../uploads');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function createStorage(subdir, allowedTypes) {
  const uploadDir = path.join(UPLOADS_BASE, subdir);
  ensureDir(uploadDir);

  return multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = path.extname(file.originalname);
      cb(null, `${subdir}-${uniqueSuffix}${ext}`);
    }
  });
}

function fileFilter(allowedTypes) {
  return (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Tipo de archivo no permitido. Permitidos: ${allowedTypes.join(', ')}`), false);
    }
  };
}

const uploadOC = multer({
  storage: createStorage('oc', ['.pdf', '.png', '.jpg', '.jpeg']),
  fileFilter: fileFilter(['.pdf', '.png', '.jpg', '.jpeg']),
  limits: { fileSize: 10 * 1024 * 1024 }
});

const uploadCSF = multer({
  storage: createStorage('csf', ['.pdf']),
  fileFilter: fileFilter(['.pdf']),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const uploadAdicional = multer({
  storage: createStorage('adicionales', ['.pdf', '.png', '.jpg', '.jpeg', '.xlsx', '.xls']),
  fileFilter: fileFilter(['.pdf', '.png', '.jpg', '.jpeg', '.xlsx', '.xls']),
  limits: { fileSize: 10 * 1024 * 1024 }
});

const uploadStock = multer({
  storage: createStorage('stock', ['.xlsx', '.xls']),
  fileFilter: fileFilter(['.xlsx', '.xls']),
  limits: { fileSize: 5 * 1024 * 1024 }
});

function handleMulterError(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Archivo demasiado grande' });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
}

module.exports = {
  uploadOC,
  uploadCSF,
  uploadAdicional,
  uploadStock,
  handleMulterError
};
