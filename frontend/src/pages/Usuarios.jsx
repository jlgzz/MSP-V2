import { useState, useEffect } from 'react'
import { usuarios } from '../api'

export default function Usuarios() {
  const [usuariosList, setUsuariosList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingUsuario, setEditingUsuario] = useState(null)
  const [formData, setFormData] = useState({
    nombre: '',
    email: '',
    password: '',
    rol: 'vendedor'
  })

  useEffect(() => {
    loadUsuarios()
  }, [])

  async function loadUsuarios() {
    setLoading(true)
    try {
      const data = await usuarios.list()
      setUsuariosList(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function openModal(usuario = null) {
    if (usuario) {
      setEditingUsuario(usuario)
      setFormData({
        nombre: usuario.nombre,
        email: usuario.email,
        password: '',
        rol: usuario.rol
      })
    } else {
      setEditingUsuario(null)
      setFormData({
        nombre: '',
        email: '',
        password: '',
        rol: 'vendedor'
      })
    }
    setShowModal(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    try {
      if (editingUsuario) {
        const data = {
          nombre: formData.nombre,
          email: formData.email,
          rol: formData.rol
        }
        await usuarios.update(editingUsuario.id, data)

        if (formData.password) {
          await usuarios.updatePassword(editingUsuario.id, formData.password)
        }
      } else {
        if (!formData.password) {
          setError('La contraseña es obligatoria para nuevos usuarios')
          return
        }
        await usuarios.create(formData)
      }
      setShowModal(false)
      loadUsuarios()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleToggleActivo(usuario) {
    try {
      await usuarios.update(usuario.id, { activo: !usuario.activo })
      loadUsuarios()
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
        <h2>Gestión de Usuarios</h2>
        <button className="btn btn-primary" onClick={() => openModal()}>
          + Nuevo Usuario
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {usuariosList.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">👤</div>
            <p>No hay usuarios registrados</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Email</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Creado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {usuariosList.map(usuario => (
                  <tr key={usuario.id}>
                    <td><strong>{usuario.nombre}</strong></td>
                    <td>{usuario.email}</td>
                    <td>
                      <span className="badge" style={{ textTransform: 'capitalize' }}>
                        {usuario.rol}
                      </span>
                    </td>
                    <td>
                      {usuario.activo ? (
                        <span className="badge badge-success">Activo</span>
                      ) : (
                        <span className="badge badge-danger">Inactivo</span>
                      )}
                    </td>
                    <td>{new Date(usuario.created_at).toLocaleDateString()}</td>
                    <td>
                      <button className="btn btn-sm btn-secondary" onClick={() => openModal(usuario)}>
                        Editar
                      </button>
                      <button
                        className={`btn btn-sm ${usuario.activo ? 'btn-danger' : 'btn-success'}`}
                        onClick={() => handleToggleActivo(usuario)}
                        style={{ marginLeft: '0.5rem' }}
                      >
                        {usuario.activo ? 'Desactivar' : 'Activar'}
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
                {editingUsuario ? 'Editar Usuario' : 'Nuevo Usuario'}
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
                  <label className="form-label">Email *</label>
                  <input
                    type="email"
                    className="form-input"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Contraseña {editingUsuario ? '(dejar vacío para no cambiar)' : '*'}
                  </label>
                  <input
                    type="password"
                    className="form-input"
                    value={formData.password}
                    onChange={e => setFormData({ ...formData, password: e.target.value })}
                    required={!editingUsuario}
                    minLength={6}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Rol *</label>
                  <select
                    className="form-select"
                    value={formData.rol}
                    onChange={e => setFormData({ ...formData, rol: e.target.value })}
                    required
                  >
                    <option value="vendedor">Vendedor</option>
                    <option value="almacen">Almacén</option>
                    <option value="administracion">Administración</option>
                    <option value="gerencia">Gerencia</option>
                    <option value="soporte">Soporte</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingUsuario ? 'Guardar Cambios' : 'Crear Usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
