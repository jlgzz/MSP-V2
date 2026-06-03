const API_BASE = '/api';

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request(endpoint, options = {}) {
  const { method = 'GET', body, headers = {}, ...rest } = options;

  const config = {
    method,
    headers: {
      ...headers
    },
    credentials: 'include',
    ...rest
  };

  if (body && !(body instanceof FormData)) {
    config.headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(body);
  } else if (body instanceof FormData) {
    config.body = body;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, config);

  let data;
  const contentType = response.headers.get('content-type');

  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    throw new ApiError(
      data.error || data.message || 'Error en la petición',
      response.status,
      data
    );
  }

  return data;
}

export const api = {
  get: (endpoint, options) => request(endpoint, { method: 'GET', ...options }),
  post: (endpoint, body, options) => request(endpoint, { method: 'POST', body, ...options }),
  put: (endpoint, body, options) => request(endpoint, { method: 'PUT', body, ...options }),
  delete: (endpoint, options) => request(endpoint, { method: 'DELETE', ...options }),
  upload: (endpoint, formData, options) => request(endpoint, { method: 'POST', body: formData, ...options })
};

export const auth = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  changePassword: (passwordActual, passwordNueva) =>
    api.put('/auth/password', { passwordActual, passwordNueva })
};

export const clientes = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/clientes${query ? '?' + query : ''}`);
  },
  get: (id) => api.get(`/clientes/${id}`),
  create: (data) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        formData.append(key, value);
      }
    });
    return api.upload('/clientes', formData);
  },
  update: (id, data) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        formData.append(key, value);
      }
    });
    return api.upload(`/clientes/${id}`, formData, { method: 'PUT' });
  },
  delete: (id) => api.delete(`/clientes/${id}`)
};

export const catalogo = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/catalogo${query ? '?' + query : ''}`);
  },
  get: (id) => api.get(`/catalogo/${id}`),
  getBySku: (sku) => api.get(`/catalogo/sku/${sku}`),
  create: (data) => api.post('/catalogo', data),
  update: (id, data) => api.put(`/catalogo/${id}`, data),
  delete: (id) => api.delete(`/catalogo/${id}`)
};

export const ordenes = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/ordenes${query ? '?' + query : ''}`);
  },
  get: (id) => api.get(`/ordenes/${id}`),
  create: (data) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (key === 'items') {
        value.forEach((item, index) => {
          Object.entries(item).forEach(([itemKey, itemValue]) => {
            formData.append(`items[${index}][${itemKey}]`, itemValue);
          });
        });
      } else if (value !== null && value !== undefined) {
        formData.append(key, value);
      }
    });
    return api.upload('/ordenes', formData);
  },
  update: (id, data) => api.put(`/ordenes/${id}`, data),
  toggleCongelar: (id) => api.put(`/ordenes/${id}/congelar`),
  addArchivos: (id, files) => {
    const formData = new FormData();
    files.forEach(file => formData.append('archivos', file));
    return api.upload(`/ordenes/${id}/archivos`, formData);
  },
  deleteArchivo: (id, archivoId) => api.delete(`/ordenes/${id}/archivos/${archivoId}`),
  replaceArchivoOC: (id, file) => {
    const formData = new FormData();
    formData.append('pdf_oc', file);
    return api.upload(`/ordenes/${id}/archivo-oc`, formData, { method: 'PUT' });
  }
};

export const items = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/items${query ? '?' + query : ''}`);
  },
  get: (id) => api.get(`/items/${id}`),
  update: (id, data) => api.put(`/items/${id}`, data),
  updateNotas: (id, notasRapidas) => api.post(`/items/${id}/notas`, { notas_rapidas: notasRapidas }),
  resumenSku: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/items/resumen-sku${query ? '?' + query : ''}`);
  }
};

export const cortes = {
  list: () => api.get('/cortes'),
  preview: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/cortes/preview${query ? '?' + query : ''}`);
  },
  create: (params = {}) => api.post('/cortes', params),
  get: (id) => api.get(`/cortes/${id}`),
  downloadCsv: (id) => `${API_BASE}/cortes/${id}/csv`
};

export const stock = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/stock${query ? '?' + query : ''}`);
  },
  historial: () => api.get('/stock/historial'),
  cargar: (file) => {
    const formData = new FormData();
    formData.append('archivo', file);
    return api.upload('/stock/cargar', formData);
  },
  update: (sku, cantidad) => api.put(`/stock/${sku}`, { cantidad })
};

export const comentarios = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/comentarios${query ? '?' + query : ''}`);
  },
  get: (id) => api.get(`/comentarios/${id}`),
  create: (data) => api.post('/comentarios', data),
  update: (id, data) => api.put(`/comentarios/${id}`, data)
};

export const notasRapidas = {
  list: () => api.get('/notas-rapidas'),
  create: (nombre) => api.post('/notas-rapidas', { nombre }),
  update: (id, data) => api.put(`/notas-rapidas/${id}`, data),
  delete: (id) => api.delete(`/notas-rapidas/${id}`)
};

export const usuarios = {
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/usuarios${query ? '?' + query : ''}`);
  },
  get: (id) => api.get(`/usuarios/${id}`),
  create: (data) => api.post('/usuarios', data),
  update: (id, data) => api.put(`/usuarios/${id}`, data),
  updatePassword: (id, password) => api.put(`/usuarios/${id}/password`, { password })
};

export { ApiError };
