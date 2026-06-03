import { useState, useEffect } from 'react'
import { catalogo } from '../api'

export default function Catalogo() {
  const [productos, setProductos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [marcaFilter, setMarcaFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingProducto, setEditingProducto] = useState(null)
  const [formData, setFormData] = useState({
    sku: '',
    descripcion: '',
    marca: 'SMC',
    precio: 0,
    moneda: 'MXN'
  })

  useEffect(() => {
    loadProductos()
  }, [search, marcaFilter])

  async function loadProductos() {
    setLoading(true)
    try {
      const params = {}
      if (search) params.q = search
      if (marcaFilter) params.marca = marcaFilter
      const data = await catalogo.list(params)
      setProductos(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function openModal(producto = null) {
    if (producto) {
      setEditingProducto(producto)
      setFormData({
        sku: producto.sku,
        descripcion: producto.descripcion,
        marca: producto.marca,
        precio: producto.precio,
        moneda: producto.moneda
      })
    } else {
      setEditingProducto(null)
      setFormData({
        sku: '',
        descripcion: '',
        marca: 'SMC',
        precio: 0,
        moneda: 'MXN'
      })
    }
    setShowModal(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    try {
      if (editingProducto) {
        await catalogo.update(editingProducto.id, formData)
      } else {
        await catalogo.create(formData)
      }
      setShowModal(false)
      loadProductos()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(id) {
    if (!confirm('¿Desactivar este producto?')) return

    try {
      await catalogo.delete(id)
      loadProductos()
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h2>Catálogo de Productos</h2>
        <button className="btn btn-primary" onClick={() => openModal()}>
          + Nuevo Producto
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="filters">
          <div className="filter-group">
            <label className="filter-label">Buscar</label>
            <input
              type="text"
              className="filter-input"
              placeholder="SKU o descripción..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">Marca</label>
            <select
              className="filter-input"
              value={marcaFilter}
              onChange={e => setMarcaFilter(e.target.value)}
            >
              <option value="">Todas</option>
              <option value="SMC">SMC</option>
              <option value="Phoenix Contact">Phoenix Contact</option>
              <option value="Balluff">Balluff</option>
              <option value="Rittal">Rittal</option>
              <option value="Prevost">Prevost</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
        </div>

        {productos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📦</div>
            <p>No hay productos en el catálogo</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Descripción</th>
                  <th>Marca</th>
                  <th>Precio</th>
                  <th>Moneda</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {productos.map(producto => (
                  <tr key={producto.id}>
                    <td><strong>{producto.sku}</strong></td>
                    <td>{producto.descripcion}</td>
                    <td>{producto.marca}</td>
                    <td>${producto.precio.toFixed(2)}</td>
                    <td>{producto.moneda}</td>
                    <td>
                      <button className="btn btn-sm btn-secondary" onClick={() => openModal(producto)}>
                        Editar
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(producto.id)} style={{ marginLeft: '0.5rem' }}>
                        Desactivar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingProducto ? 'Editar Producto' : 'Nuevo Producto'}
              </h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">SKU *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.sku}
                    onChange={e => setFormData({ ...formData, sku: e.target.value.toUpperCase() })}
                    required
                    placeholder="Ej: SMC-CQ2B32-50D"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Descripción *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.descripcion}
                    onChange={e => setFormData({ ...formData, descripcion: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Marca *</label>
                  <select
                    className="form-select"
                    value={formData.marca}
                    onChange={e => setFormData({ ...formData, marca: e.target.value })}
                    required
                  >
                    <option value="SMC">SMC</option>
                    <option value="Phoenix Contact">Phoenix Contact</option>
                    <option value="Balluff">Balluff</option>
                    <option value="Rittal">Rittal</option>
                    <option value="Prevost">Prevost</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Precio</label>
                    <input
                      type="number"
                      className="form-input"
                      value={formData.precio}
                      onChange={e => setFormData({ ...formData, precio: parseFloat(e.target.value) || 0 })}
                      step="0.01"
                      min="0"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Moneda</label>
                    <select
                      className="form-select"
                      value={formData.moneda}
                      onChange={e => setFormData({ ...formData, moneda: e.target.value })}
                    >
                      <option value="MXN">MXN</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingProducto ? 'Guardar Cambios' : 'Crear Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
