import { useState, useEffect } from 'react'
import { clientes } from '../api'

export default function Clientes() {
  const [clientesList, setClientesList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingCliente, setEditingCliente] = useState(null)
  const [formData, setFormData] = useState({
    nombre: '',
    rfc: '',
    dias_credito: 0,
    direccion: '',
    notas: '',
    pdf_csf: null
  })

  useEffect(() => {
    loadClientes()
  }, [search])

  async function loadClientes() {
    setLoading(true)
    try {
      const params = {}
      if (search) params.q = search
      const data = await clientes.list(params)
      setClientesList(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function openModal(cliente = null) {
    if (cliente) {
      setEditingCliente(cliente)
      setFormData({
        nombre: cliente.nombre,
        rfc: cliente.rfc || '',
        dias_credito: cliente.dias_credito,
        direccion: cliente.direccion || '',
        notas: cliente.notas || '',
        pdf_csf: null
      })
    } else {
      setEditingCliente(null)
      setFormData({
        nombre: '',
        rfc: '',
        dias_credito: 0,
        direccion: '',
        notas: '',
        pdf_csf: null
      })
    }
    setShowModal(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    try {
      if (editingCliente) {
        await clientes.update(editingCliente.id, formData)
      } else {
        await clientes.create(formData)
      }
      setShowModal(false)
      loadClientes()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(id) {
    if (!confirm('¿Desactivar este cliente?')) return

    try {
      await clientes.delete(id)
      loadClientes()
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
        <h2>Clientes</h2>
        <button className="btn btn-primary" onClick={() => openModal()}>
          + Nuevo Cliente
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
              placeholder="Nombre o RFC..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {clientesList.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">👥</div>
            <p>No hay clientes registrados</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>RFC</th>
                  <th>Días Crédito</th>
                  <th>Dirección</th>
                  <th>CSF</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {clientesList.map(cliente => (
                  <tr key={cliente.id}>
                    <td><strong>{cliente.nombre}</strong></td>
                    <td>{cliente.rfc || '-'}</td>
                    <td>{cliente.dias_credito}</td>
                    <td>{cliente.direccion || '-'}</td>
                    <td>
                      {cliente.pdf_csf ? (
                        <a href={`/${cliente.pdf_csf}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-secondary">
                          Ver CSF
                        </a>
                      ) : (
                        <span style={{ color: '#999' }}>Sin CSF</span>
                      )}
                    </td>
                    <td>
                      <button className="btn btn-sm btn-secondary" onClick={() => openModal(cliente)}>
                        Editar
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(cliente.id)} style={{ marginLeft: '0.5rem' }}>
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
                {editingCliente ? 'Editar Cliente' : 'Nuevo Cliente'}
              </h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Nombre *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.nombre}
                    onChange={e => setFormData({ ...formData, nombre: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">RFC</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.rfc}
                    onChange={e => setFormData({ ...formData, rfc: e.target.value.toUpperCase() })}
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Días de Crédito</label>
                    <input
                      type="number"
                      className="form-input"
                      value={formData.dias_credito}
                      onChange={e => setFormData({ ...formData, dias_credito: parseInt(e.target.value) || 0 })}
                      min="0"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Dirección</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.direccion}
                    onChange={e => setFormData({ ...formData, direccion: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Notas</label>
                  <textarea
                    className="form-textarea"
                    value={formData.notas}
                    onChange={e => setFormData({ ...formData, notas: e.target.value })}
                    placeholder="Contactos, información relevante..."
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">CSF (Constancia de Situación Fiscal)</label>
                  <input
                    type="file"
                    className="form-input"
                    accept=".pdf"
                    onChange={e => setFormData({ ...formData, pdf_csf: e.target.files[0] })}
                  />
                  {editingCliente?.pdf_csf && (
                    <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                      CSF actual: <a href={`/${editingCliente.pdf_csf}`} target="_blank" rel="noopener noreferrer">Ver archivo</a>
                    </p>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingCliente ? 'Guardar Cambios' : 'Crear Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
