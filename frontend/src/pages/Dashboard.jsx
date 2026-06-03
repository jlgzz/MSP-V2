import { useAuth } from '../App'

export default function Dashboard() {
  const { usuario } = useAuth()

  return (
    <div>
      <div className="page-header">
        <h2>Dashboard</h2>
        <p>Bienvenido, {usuario.nombre}</p>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Resumen</h3>
        </div>
        <p>Selecciona una opción del menú lateral para comenzar.</p>
      </div>
    </div>
  )
}
