export default function NotFound() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: '4rem', color: '#041C4C' }}>404</h1>
        <p style={{ fontSize: '1.25rem', color: '#666' }}>Página no encontrada</p>
        <a href="/" style={{ color: '#041C4C', marginTop: '1rem', display: 'inline-block' }}>
          Volver al inicio
        </a>
      </div>
    </div>
  )
}
