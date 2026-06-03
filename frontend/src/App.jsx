import { useState, useEffect, createContext, useContext } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { auth } from './api'

import Login from './pages/Login'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import OrdenesNueva from './pages/OrdenesNueva'
import OrdenesList from './pages/OrdenesList'
import OrdenesDetalle from './pages/OrdenesDetalle'
import AlmacenDashboard from './pages/AlmacenDashboard'
import Stock from './pages/Stock'
import Clientes from './pages/Clientes'
import Catalogo from './pages/Catalogo'
import Usuarios from './pages/Usuarios'
import NotFound from './pages/NotFound'

export const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkAuth()
  }, [])

  async function checkAuth() {
    try {
      const data = await auth.me()
      setUsuario(data.usuario)
    } catch {
      setUsuario(null)
    } finally {
      setLoading(false)
    }
  }

  async function login(email, password) {
    const data = await auth.login(email, password)
    setUsuario(data.usuario)
    return data
  }

  async function logout() {
    await auth.logout()
    setUsuario(null)
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    )
  }

  return (
    <AuthContext.Provider value={{ usuario, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

function ProtectedRoute({ children, roles }) {
  const { usuario } = useAuth()
  const location = useLocation()

  if (!usuario) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (roles && !roles.includes(usuario.rol)) {
    return <Navigate to="/" replace />
  }

  return children
}

function AppRoutes() {
  const { usuario } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (usuario && window.location.pathname === '/login') {
      navigate('/')
    }
  }, [usuario, navigate])

  return (
    <Routes>
      <Route path="/login" element={
        usuario ? <Navigate to="/" replace /> : <Login />
      } />

      <Route path="/" element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={<Dashboard />} />

        <Route path="ordenes/nueva" element={
          <ProtectedRoute roles={['vendedor', 'soporte']}>
            <OrdenesNueva />
          </ProtectedRoute>
        } />

        <Route path="ordenes" element={
          <ProtectedRoute roles={['vendedor', 'soporte']}>
            <OrdenesList />
          </ProtectedRoute>
        } />

        <Route path="ordenes/:id" element={
          <ProtectedRoute>
            <OrdenesDetalle />
          </ProtectedRoute>
        } />

        <Route path="almacen" element={
          <ProtectedRoute roles={['almacen', 'administracion', 'gerencia', 'soporte']}>
            <AlmacenDashboard />
          </ProtectedRoute>
        } />

        <Route path="stock" element={
          <ProtectedRoute roles={['almacen', 'administracion', 'gerencia', 'soporte']}>
            <Stock />
          </ProtectedRoute>
        } />

        <Route path="clientes" element={
          <ProtectedRoute>
            <Clientes />
          </ProtectedRoute>
        } />

        <Route path="catalogo" element={
          <ProtectedRoute>
            <Catalogo />
          </ProtectedRoute>
        } />

        <Route path="usuarios" element={
          <ProtectedRoute roles={['soporte', 'gerencia']}>
            <Usuarios />
          </ProtectedRoute>
        } />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
