import { useState, useEffect } from 'react'
import { items, cortes, notasRapidas } from '../api'

export default function AlmacenDashboard() {
  const [itemsList, setItemsList] = useState([])
  const [resumenSku, setResumenSku] = useState([])
  const [notasList, setNotasList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showPanel, setShowPanel] = useState(false)
  const [filters, setFilters] = useState({
    estatus: '',
    marca: '',
    flete: '',
    q: '',
    desde: '',
    hasta: ''
  })

  useEffect(() => {
    loadData()
    loadNotas()
  }, [filters])

  async function loadData() {
    setLoading(true)
    try {
      const params = { con_folio_corte: '0', congelada: '0' }
      if (filters.estatus) params.estatus = filters.estatus
      if (filters.marca) params.marca = filters.marca
      if (filters.flete) params.flete = filters.flete
      if (filters.q) params.q = filters.q
      if (filters.desde) params.desde = filters.desde
      if (filters.hasta) params.hasta = filters.hasta

      const [itemsData, resumenData] = await Promise.all([
        items.list(params),
        items.resumenSku(params)
      ])

      setItemsList(itemsData)
      setResumenSku(resumenData)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadNotas() {
    try {
      const data = await notasRapidas.list()
      setNotasList(data)
    } catch (err) {
      console.error('Error loading notas:', err)
    }
  }

  async function handleUpdateItem(itemId, field, value) {
    try {
      await items.update(itemId, { [field]: value })
      loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleUpdateNotas(itemId, notasIds) {
    try {
      await items.updateNotas(itemId, notasIds)
      loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleEjecutarCorte() {
    if (!confirm('¿Ejecutar corte de pedidos? Esto cambiará el estatus de los items filtrados.')) {
      return
    }

    try {
      const params = {}
      if (filters.marca) params.marca = filters.marca
      if (filters.flete) params.flete = filters.flete
      if (filters.desde) params.desde = filters.desde
      if (filters.hasta) params.hasta = filters.hasta

      const corte = await cortes.create(params)
      alert(`Corte ejecutado: ${corte.folio}\nCSV descargado: ${corte.items.length} items`)
      loadData()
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
        <h2>Dashboard de Pedidos</h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={() => setShowPanel(!showPanel)}>
            {showPanel ? '✕ Cerrar Panel' : '📊 Resumen por SKU'}
          </button>
          <button className="btn btn-success" onClick={handleEjecutarCorte}>
            ✂️ Ejecutar Corte
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="filters">
          <div className="filter-group">
            <label className="filter-label">Buscar</label>
            <input
              type="text"
              className="filter-input"
              placeholder="SKU, folio, descripción..."
              value={filters.q}
              onChange={e => setFilters({ ...filters, q: e.target.value })}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">Estatus</label>
            <select
              className="filter-input"
              value={filters.estatus}
              onChange={e => setFilters({ ...filters, estatus: e.target.value })}
            >
              <option value="">Todos</option>
              <option value="capturado">Capturado</option>
              <option value="pedido_a_proveedor">Pedido a Proveedor</option>
              <option value="pedido">Pedido</option>
              <option value="recibido_en_msp">Recibido en MSP</option>
            </select>
          </div>
          <div className="filter-group">
            <label className="filter-label">Marca</label>
            <select
              className="filter-input"
              value={filters.marca}
              onChange={e => setFilters({ ...filters, marca: e.target.value })}
            >
              <option value="">Todas</option>
              <option value="SMC">SMC</option>
              <option value="Phoenix Contact">Phoenix Contact</option>
              <option value="Balluff">Balluff</option>
              <option value="Rittal">Rittal</option>
              <option value="Prevost">Prevost</option>
            </select>
          </div>
          <div className="filter-group">
            <label className="filter-label">Flete</label>
            <select
              className="filter-input"
              value={filters.flete}
              onChange={e => setFilters({ ...filters, flete: e.target.value })}
            >
              <option value="">Todos</option>
              <option value="normal">Normal</option>
              <option value="aereo">Aéreo</option>
              <option value="express">Express</option>
            </select>
          </div>
          <div className="filter-group">
            <label className="filter-label">Desde</label>
            <input
              type="date"
              className="filter-input"
              value={filters.desde}
              onChange={e => setFilters({ ...filters, desde: e.target.value })}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">Hasta</label>
            <input
              type="date"
              className="filter-input"
              value={filters.hasta}
              onChange={e => setFilters({ ...filters, hasta: e.target.value })}
            />
          </div>
        </div>

        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>RQ3</th>
                <th>SKU</th>
                <th>Folio Prov.</th>
                <th>Comprados</th>
                <th>Requisición</th>
                <th>Fecha</th>
                <th>Flete</th>
                <th>Marca</th>
                <th>Notas</th>
                <th>Control</th>
                <th>Estatus</th>
                <th>Llegada</th>
                <th>OC</th>
              </tr>
            </thead>
            <tbody>
              {itemsList.map(item => {
                const pendiente = item.cantidad_solicitada - (item.cantidad_comprada || 0)
                return (
                  <tr key={item.id}>
                    <td><strong>{item.folio_rq3}</strong></td>
                    <td>{item.sku}</td>
                    <td>
                      <input
                        type="text"
                        className="form-input"
                        value={item.folio_proveedor || ''}
                        onChange={e => handleUpdateItem(item.id, 'folio_proveedor', e.target.value)}
                        placeholder="Folio"
                        style={{ width: '100px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="form-input"
                        value={item.cantidad_comprada || ''}
                        onChange={e => handleUpdateItem(item.id, 'cantidad_comprada', parseInt(e.target.value))}
                        placeholder="0"
                        style={{ width: '70px' }}
                        min="0"
                      />
                    </td>
                    <td>
                      <span style={{ color: pendiente > 0 ? '#DC2626' : '#10B981' }}>
                        pendientes {pendiente}
                      </span>
                      <br />
                      <small>{item.descripcion}</small>
                    </td>
                    <td>{new Date(item.created_at).toLocaleDateString()}</td>
                    <td>
                      <span className={`badge badge-flete-${item.flete}`}>
                        {item.flete}
                      </span>
                    </td>
                    <td>{item.marca}</td>
                    <td>
                      <select
                        multiple
                        className="form-select"
                        value={item.notas?.map(n => n.id) || []}
                        onChange={e => {
                          const selected = Array.from(e.target.selectedOptions, opt => parseInt(opt.value))
                          handleUpdateNotas(item.id, selected)
                        }}
                        style={{ minWidth: '120px', height: '60px' }}
                      >
                        {notasList.map(nota => (
                          <option key={nota.id} value={nota.id}>{nota.nombre}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className="form-select"
                        value={item.estatus}
                        onChange={e => handleUpdateItem(item.id, 'estatus', e.target.value)}
                        style={{ width: '140px' }}
                      >
                        <option value="capturado">Capturado</option>
                        <option value="pedido_a_proveedor">Pedido a Prov.</option>
                        <option value="pedido">Pedido</option>
                        <option value="recibido_en_msp">Recibido MSP</option>
                        <option value="orden_de_facturacion">Orden Fact.</option>
                      </select>
                    </td>
                    <td>
                      <select
                        className="form-select"
                        value={item.estatus_pedido || ''}
                        onChange={e => handleUpdateItem(item.id, 'estatus_pedido', e.target.value)}
                        style={{ width: '120px' }}
                      >
                        <option value="">-</option>
                        <option value="Next day">Next day</option>
                        <option value="Almacén MSP">Almacén MSP</option>
                        <option value="Importación">Importación</option>
                        <option value="Fabricación local">Fabricación local</option>
                        <option value="Reabasto">Reabasto</option>
                        <option value="Otro almacén">Otro almacén</option>
                      </select>
                    </td>
                    <td>
                      <input
                        type="date"
                        className="form-input"
                        value={item.fecha_estimada_llegada || ''}
                        onChange={e => handleUpdateItem(item.id, 'fecha_estimada_llegada', e.target.value)}
                        style={{ width: '130px' }}
                      />
                    </td>
                    <td>{item.folio_cliente}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {itemsList.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">📦</div>
            <p>No hay items pendientes</p>
          </div>
        )}
      </div>

      <div className={`panel-lateral ${showPanel ? 'open' : ''}`}>
        <div className="panel-header">
          <h3>Resumen por SKU</h3>
          <button className="modal-close" onClick={() => setShowPanel(false)}>×</button>
        </div>
        <div className="panel-body">
          <p style={{ marginBottom: '1rem', color: '#666' }}>
            {resumenSku.length} SKUs únicos · {itemsList.length} items totales
          </p>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Descripción</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {resumenSku.map(item => (
                  <tr key={item.sku}>
                    <td><strong>{item.sku}</strong></td>
                    <td><small>{item.descripcion}</small></td>
                    <td>
                      <span style={{ fontWeight: 'bold', color: '#041C4C' }}>
                        {item.cantidad_total_pendiente}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
