import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ordenes } from '../api'

export default function OrdenesList() {
  const [ordenesList, setOrdenesList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState({ q: '', congelada: '' })

  useEffect(() => {
    loadOrdenes()
  }, [filters])

  async function loadOrdenes() {
    setLoading(true)
    try {
      const params = {}
      if (filters.q) params.q = filters.q
      if (filters.congelada) params.congelada = filters.congelada

      const data = await ordenes.list(params)
      setOrdenesList(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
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
        <h2>Mis Órdenes de Compra</h2>
        <Link to="/ordenes/nueva" className="btn btn-primary">
          + Nueva Orden
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="filters">
          <div className="filter-group">
            <label className="filter-label">Buscar</label>
            <input
              type="text"
              className="filter-input"
              placeholder="Folio, cliente..."
              value={filters.q}
              onChange={e => setFilters({ ...filters, q: e.target.value })}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">Estado</label>
            <select
              className="filter-input"
              value={filters.congelada}
              onChange={e => setFilters({ ...filters, congelada: e.target.value })}
            >
              <option value="">Todas</option>
              <option value="0">Activas</option>
              <option value="1">Congeladas</option>
            </select>
          </div>
        </div>

        {ordenesList.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📋</div>
            <p>No hay órdenes de compra</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>RQ3</th>
                  <th>Folio Cliente</th>
                  <th>Cliente</th>
                  <th>Items</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {ordenesList.map(oc => (
                  <tr key={oc.id} className={oc.congelada ? 'expanded-content' : ''}>
                    <td><strong>{oc.folio_rq3}</strong></td>
                    <td>{oc.folio_cliente}</td>
                    <td>{oc.cliente_nombre}</td>
                    <td>{oc.items_total}</td>
                    <td>{new Date(oc.created_at).toLocaleDateString()}</td>
                    <td>
                      {oc.congelada && <span className="badge badge-congelada">❄️ Congelada</span>}
                    </td>
                    <td>
                      <Link to={`/ordenes/${oc.id}`} className="btn btn-sm btn-secondary">
                        Ver
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
