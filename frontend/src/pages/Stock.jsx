import { useState, useEffect } from 'react'
import { stock } from '../api'

export default function Stock() {
  const [stockList, setStockList] = useState([])
  const [historial, setHistorial] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [showHistorial, setShowHistorial] = useState(false)

  useEffect(() => {
    loadStock()
    loadHistorial()
  }, [search])

  async function loadStock() {
    setLoading(true)
    try {
      const params = {}
      if (search) params.q = search
      const data = await stock.list(params)
      setStockList(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadHistorial() {
    try {
      const data = await stock.historial()
      setHistorial(data)
    } catch (err) {
      console.error('Error loading historial:', err)
    }
  }

  async function handleUpload(e) {
    const file = e.target.files[0]
    if (!file) return

    setError('')
    setSuccess('')

    try {
      const result = await stock.cargar(file)
      setSuccess(`Stock actualizado: ${result.actualizados} registros`)
      if (result.errores && result.errores.length > 0) {
        setError(`Errores: ${result.errores.join(', ')}`)
      }
      loadStock()
      loadHistorial()
      e.target.value = ''
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleUpdateStock(sku, cantidad) {
    try {
      await stock.update(sku, cantidad)
      loadStock()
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
        <h2>Stock Local</h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={() => setShowHistorial(!showHistorial)}>
            {showHistorial ? '✕ Cerrar Historial' : '📋 Historial'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Cargar Stock desde Excel</h3>
        </div>

        <div className="file-upload">
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleUpload}
            style={{ display: 'none' }}
            id="stock-upload"
          />
          <label htmlFor="stock-upload" style={{ cursor: 'pointer' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📊</div>
            <p><strong>Haz clic para subir archivo Excel</strong></p>
            <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.5rem' }}>
              El archivo debe tener columnas: SKU y Cantidad
            </p>
          </label>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Inventario Actual ({stockList.length} productos)</h3>
        </div>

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
        </div>

        {stockList.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📦</div>
            <p>No hay productos en stock</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Descripción</th>
                  <th>Marca</th>
                  <th>Cantidad</th>
                  <th>Actualizado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {stockList.map(item => (
                  <tr key={item.id}>
                    <td><strong>{item.sku}</strong></td>
                    <td>{item.producto_descripcion || '-'}</td>
                    <td>{item.producto_marca || '-'}</td>
                    <td>
                      <input
                        type="number"
                        className="form-input"
                        value={item.cantidad}
                        onChange={e => handleUpdateStock(item.sku, parseInt(e.target.value))}
                        min="0"
                        style={{ width: '80px' }}
                      />
                    </td>
                    <td>{new Date(item.updated_at).toLocaleDateString()}</td>
                    <td>
                      {item.cantidad === 0 && (
                        <span className="badge badge-danger">Sin stock</span>
                      )}
                      {item.cantidad > 0 && item.cantidad < 5 && (
                        <span className="badge badge-warning">Bajo</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showHistorial && (
        <div className={`panel-lateral open`}>
          <div className="panel-header">
            <h3>Historial de Cargas</h3>
            <button className="modal-close" onClick={() => setShowHistorial(false)}>×</button>
          </div>
          <div className="panel-body">
            {historial.length === 0 ? (
              <p style={{ color: '#666' }}>No hay cargas registradas</p>
            ) : (
              <div>
                {historial.map(carga => (
                  <div key={carga.id} style={{ padding: '0.75rem', borderBottom: '1px solid #eee' }}>
                    <div style={{ fontWeight: '500' }}>{carga.cargado_por_nombre}</div>
                    <div style={{ fontSize: '0.875rem', color: '#666' }}>
                      {new Date(carga.created_at).toLocaleString()}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#999', marginTop: '0.25rem' }}>
                      {carga.archivo}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
