import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../App'

const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', roles: ['*'] },
  { path: '/ordenes/nueva', label: 'Nueva Orden', roles: ['vendedor', 'soporte'] },
  { path: '/ordenes', label: 'Mis Órdenes', roles: ['vendedor', 'soporte'] },
  { path: '/almacen', label: 'Dashboard Pedidos', roles: ['almacen', 'administracion', 'gerencia', 'soporte'] },
  { path: '/stock', label: 'Stock Local', roles: ['almacen', 'administracion', 'gerencia', 'soporte'] },
  { path: '/clientes', label: 'Clientes', roles: ['*'] },
  { path: '/catalogo', label: 'Catálogo', roles: ['*'] },
  { path: '/usuarios', label: 'Usuarios', roles: ['soporte', 'gerencia'] }
]

export default function Layout() {
  const { usuario, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  const visibleItems = NAV_ITEMS.filter(item =>
    item.roles.includes('*') || item.roles.includes(usuario.rol)
  )

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1>MSP v2</h1>
        </div>

        <nav>
          <ul className="sidebar-nav">
            {visibleItems.map(item => (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  className={({ isActive }) => isActive ? 'active' : ''}
                  end={item.path === '/'}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sidebar-user">
          <div className="sidebar-user-name">{usuario.nombre}</div>
          <div className="sidebar-user-role">{usuario.rol}</div>
          <button className="btn btn-sm btn-secondary" onClick={handleLogout} style={{ marginTop: '0.5rem', width: '100%' }}>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  )
}
