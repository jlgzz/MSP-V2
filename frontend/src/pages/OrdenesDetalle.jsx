import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ordenes, comentarios } from '../api'
import { useAuth } from '../App'

export default function OrdenesDetalle() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { usuario } = useAuth()

  const [oc, setOc] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showComentarioModal, setShowComentarioModal] = useState(false)
  const [comentario, setComentario] = useState({ contenido: '', tipo: 'consulta_general', congelar: false })

  useEffect(() => {
    loadOrden()
  }, [id])

  async function loadOrden() {
    try {
      const data = await ordenes.get(id)
      setOc(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleToggleCongelar() {
    try {
      await ordenes.toggleCongelar(id)
      loadOrden()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleAddComentario(e) {
    e.preventDefault()
    try {
      await comentarios.create({
        oc_id: parseInt(id),
        contenido: comentario.contenido,
        tipo: comentario.tipo,
        congelar: comentario.congelar
      })
      setShowComentarioModal(false)
      setComentario({ contenido: '', tipo: 'consulta_general', congelar: false })
      loadOrden()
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

  if (!oc) {
    return <div className="alert alert-error">Orden no encontrada</div>
  }

  const puedeDescongelar = usuario.rol === 'soporte' ||
    usuario.rol === 'almacen' ||
    usuario.rol === 'administracion' ||
    usuario.id === oc.vendedor_id

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Orden {oc.folio_rq3}</h2>
          <p>Folio Cliente: {oc.folio_cliente}</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={() => navigate(-1)}>
            ← Volver
          </button>
          <button className="btn btn-primary" onClick={() => setShowComentarioModal(true)}>
            + Comentario
          </button>
          {puedeDescongelar && (
            <button
              className={`btn ${oc.congelada ? 'btn-success' : 'btn-danger'}`}
              onClick={handleToggleCongelar}
            >
              {oc.congelada ? '🔓 Descongelar' : '❄️ Congelar'}
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {oc.congelada && (
        <div className="alert alert-warning">
          ⚠️ Esta orden está <strong>congelada</strong>. Los items no pueden avanzar de estatus.
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Información General</h3>
        </div>

        <div className="form-row">
          <div>
            <strong>Cliente:</strong> {oc.cliente_nombre}
          </div>
          <div>
            <strong>Vendedor:</strong> {oc.vendedor_nombre}
          </div>
          <div>
            <strong>Fecha:</strong> {new Date(oc.created_at).toLocaleString()}
          </div>
          <div>
            <strong>Días de Crédito:</strong> {oc.cliente_dias_credito}
          </div>
        </div>

        {oc.notas && (
          <div style={{ marginTop: '1rem' }}>
            <strong>Notas:</strong>
            <p>{oc.notas}</p>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Items ({oc.items_total})</h3>
        </div>

        <div className="table-container">
          <table className="table items-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Descripción</th>
                <th>Marca</th>
                <th>Cantidad</th>
                <th>Precio</th>
                <th>Flete</th>
                <th>Estatus</th>
              </tr>
            </thead>
            <tbody>
              {oc.items.map(item => (
                <tr key={item.id}>
                  <td><strong>{item.sku}</strong></td>
                  <td>{item.descripcion}</td>
                  <td>{item.marca}</td>
                  <td>{item.cantidad_solicitada}</td>
                  <td>${item.precio.toFixed(2)} {item.moneda}</td>
                  <td>
                    <span className={`badge badge-flete-${item.flete}`}>
                      {item.flete}
                    </span>
                  </td>
                  <td>
                    <span className={`badge badge-${item.estatus}`}>
                      {item.estatus.replace(/_/g, ' ')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Archivos</h3>
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <strong>PDF de la Orden:</strong>
          <a href={`/${oc.pdf_oc}`} target="_blank" rel="noopener noreferrer" style={{ marginLeft: '0.5rem' }}>
            Ver PDF
          </a>
        </div>

        {oc.archivos.filter(a => a.tipo === 'extra').length > 0 && (
          <div>
            <strong>Archivos Adicionales:</strong>
            <div className="file-list">
              {oc.archivos.filter(a => a.tipo === 'extra').map(archivo => (
                <div key={archivo.id} className="file-item">
                  <span>{archivo.nombre}</span>
                  <a href={`/${archivo.ruta}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-secondary">
                    Descargar
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showComentarioModal && (
        <div className="modal-overlay" onClick={() => setShowComentarioModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Agregar Comentario</h3>
              <button className="modal-close" onClick={() => setShowComentarioModal(false)}>×</button>
            </div>
            <form onSubmit={handleAddComentario}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select
                    className="form-select"
                    value={comentario.tipo}
                    onChange={e => setComentario({ ...comentario, tipo: e.target.value })}
                  >
                    <option value="consulta_general">Consulta General</option>
                    <option value="error_num_parte">Error en Número de Parte</option>
                    <option value="cantidad_incorrecta">Cantidad Incorrecta</option>
                    <option value="problema_proveedor">Problema con Proveedor</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Comentario *</label>
                  <textarea
                    className="form-textarea"
                    value={comentario.contenido}
                    onChange={e => setComentario({ ...comentario, contenido: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <input
                      type="checkbox"
                      checked={comentario.congelar}
                      onChange={e => setComentario({ ...comentario, congelar: e.target.checked })}
                    />
                    <span>Congelar esta orden</span>
                  </label>
                  <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                    Al congelar, los items no podrán avanzar de estatus
                  </p>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowComentarioModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Agregar Comentario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
