import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { clientes, catalogo, ordenes } from '../api'

export default function OrdenesNueva() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [clientesList, setClientesList] = useState([])
  const [catalogoList, setCatalogoList] = useState([])

  const [folioCliente, setFolioCliente] = useState('')
  const [clienteId, setClienteId] = useState('')
  const [notas, setNotas] = useState('')
  const [pdfOC, setPdfOC] = useState(null)
  const [items, setItems] = useState([{ sku: '', descripcion: '', marca: 'SMC', cantidad_solicitada: 1, precio: 0, moneda: 'MXN', flete: 'normal' }])

  const [showClienteModal, setShowClienteModal] = useState(false)
  const [nuevoCliente, setNuevoCliente] = useState({ nombre: '', rfc: '', dias_credito: 0, direccion: '', notas: '' })

  useEffect(() => {
    loadClientes()
    loadCatalogo()
  }, [])

  async function loadClientes() {
    try {
      const data = await clientes.list()
      setClientesList(data)
    } catch (err) {
      setError('Error al cargar clientes')
    }
  }

  async function loadCatalogo() {
    try {
      const data = await catalogo.list()
      setCatalogoList(data)
    } catch (err) {
      setError('Error al cargar catálogo')
    }
  }

  function addItem() {
    setItems([...items, { sku: '', descripcion: '', marca: 'SMC', cantidad_solicitada: 1, precio: 0, moneda: 'MXN', flete: 'normal' }])
  }

  function removeItem(index) {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index))
    }
  }

  function updateItem(index, field, value) {
    const newItems = [...items]
    newItems[index][field] = value

    if (field === 'sku') {
      const producto = catalogoList.find(p => p.sku === value.toUpperCase())
      if (producto) {
        newItems[index].descripcion = producto.descripcion
        newItems[index].marca = producto.marca
        newItems[index].precio = producto.precio
        newItems[index].moneda = producto.moneda
      }
    }

    setItems(newItems)
  }

  async function handleCreateCliente(e) {
    e.preventDefault()
    try {
      const cliente = await clientes.create(nuevoCliente)
      setClientesList([...clientesList, cliente])
      setClienteId(cliente.id)
      setShowClienteModal(false)
      setNuevoCliente({ nombre: '', rfc: '', dias_credito: 0, direccion: '', notas: '' })
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!folioCliente.trim()) {
      setError('Folio del cliente es obligatorio')
      return
    }

    if (!clienteId) {
      setError('Debe seleccionar un cliente')
      return
    }

    if (!pdfOC) {
      setError('Debe subir el PDF de la orden')
      return
    }

    const itemsValidos = items.filter(item => item.sku.trim() && item.descripcion.trim())
    if (itemsValidos.length === 0) {
      setError('Debe agregar al menos un item completo')
      return
    }

    setLoading(true)

    try {
      const data = {
        folio_cliente: folioCliente,
        cliente_id: parseInt(clienteId),
        notas: notas || null,
        pdf_oc: pdfOC,
        items: itemsValidos
      }

      const oc = await ordenes.create(data)
      navigate(`/ordenes/${oc.id}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Nueva Orden de Compra</h2>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Información General</h3>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Folio del Cliente *</label>
              <input
                type="text"
                className="form-input"
                value={folioCliente}
                onChange={e => setFolioCliente(e.target.value)}
                required
                placeholder="Ej: OC-2024-001"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Cliente *</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <select
                  className="form-select"
                  value={clienteId}
                  onChange={e => setClienteId(e.target.value)}
                  required
                  style={{ flex: 1 }}
                >
                  <option value="">Seleccionar cliente...</option>
                  {clientesList.map(c => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowClienteModal(true)}
                >
                  + Nuevo
                </button>
              </div>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Notas</label>
            <textarea
              className="form-textarea"
              value={notas}
              onChange={e => setNotas(e.target.value)}
              placeholder="Notas adicionales..."
            />
          </div>

          <div className="form-group">
            <label className="form-label">PDF de la Orden *</label>
            <input
              type="file"
              className="form-input"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={e => setPdfOC(e.target.files[0])}
              required
            />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Items</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addItem}>
              + Agregar Item
            </button>
          </div>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Descripción</th>
                  <th>Marca</th>
                  <th>Cantidad</th>
                  <th>Precio</th>
                  <th>Moneda</th>
                  <th>Flete</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={index}>
                    <td>
                      <input
                        type="text"
                        className="form-input"
                        value={item.sku}
                        onChange={e => updateItem(index, 'sku', e.target.value)}
                        placeholder="SKU"
                        style={{ width: '120px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="form-input"
                        value={item.descripcion}
                        onChange={e => updateItem(index, 'descripcion', e.target.value)}
                        placeholder="Descripción"
                        required
                      />
                    </td>
                    <td>
                      <select
                        className="form-select"
                        value={item.marca}
                        onChange={e => updateItem(index, 'marca', e.target.value)}
                        style={{ width: '150px' }}
                      >
                        <option value="SMC">SMC</option>
                        <option value="Phoenix Contact">Phoenix Contact</option>
                        <option value="Balluff">Balluff</option>
                        <option value="Rittal">Rittal</option>
                        <option value="Prevost">Prevost</option>
                        <option value="Otro">Otro</option>
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        className="form-input"
                        value={item.cantidad_solicitada}
                        onChange={e => updateItem(index, 'cantidad_solicitada', parseInt(e.target.value))}
                        min="1"
                        required
                        style={{ width: '80px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="form-input"
                        value={item.precio}
                        onChange={e => updateItem(index, 'precio', parseFloat(e.target.value))}
                        step="0.01"
                        min="0"
                        style={{ width: '100px' }}
                      />
                    </td>
                    <td>
                      <select
                        className="form-select"
                        value={item.moneda}
                        onChange={e => updateItem(index, 'moneda', e.target.value)}
                        style={{ width: '80px' }}
                      >
                        <option value="MXN">MXN</option>
                        <option value="USD">USD</option>
                      </select>
                    </td>
                    <td>
                      <select
                        className="form-select"
                        value={item.flete}
                        onChange={e => updateItem(index, 'flete', e.target.value)}
                        style={{ width: '100px' }}
                      >
                        <option value="normal">Normal</option>
                        <option value="aereo">Aéreo</option>
                        <option value="express">Express</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => removeItem(index)}
                        disabled={items.length === 1}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/ordenes')}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Creando...' : 'Crear Orden'}
          </button>
        </div>
      </form>

      {showClienteModal && (
        <div className="modal-overlay" onClick={() => setShowClienteModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Nuevo Cliente</h3>
              <button className="modal-close" onClick={() => setShowClienteModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateCliente}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Nombre *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={nuevoCliente.nombre}
                    onChange={e => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">RFC</label>
                  <input
                    type="text"
                    className="form-input"
                    value={nuevoCliente.rfc}
                    onChange={e => setNuevoCliente({ ...nuevoCliente, rfc: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Días de Crédito</label>
                    <input
                      type="number"
                      className="form-input"
                      value={nuevoCliente.dias_credito}
                      onChange={e => setNuevoCliente({ ...nuevoCliente, dias_credito: parseInt(e.target.value) || 0 })}
                      min="0"
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Dirección</label>
                  <input
                    type="text"
                    className="form-input"
                    value={nuevoCliente.direccion}
                    onChange={e => setNuevoCliente({ ...nuevoCliente, direccion: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Notas</label>
                  <textarea
                    className="form-textarea"
                    value={nuevoCliente.notas}
                    onChange={e => setNuevoCliente({ ...nuevoCliente, notas: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowClienteModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Crear Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
