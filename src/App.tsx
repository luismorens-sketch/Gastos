import { useCallback, useEffect, useState } from 'react';
import { Boton } from './Boton';
import { Apuntar } from './Apuntar';
import { Dashboard } from './Dashboard';
import { Datos } from './Datos';
import { leerTodos } from './almacen';
import { avisoDeCopia } from './avisoCopia';
import { SIN_FILTROS } from './filtros';
import type { Apunte } from './modelo';

const PESTANAS = [
  { id: 'apuntar', nombre: 'Apuntar', icono: 'M12 5v14M5 12h14' },
  { id: 'datos', nombre: 'Datos', icono: 'M4 6h16M4 12h16M4 18h10' },
  { id: 'dashboard', nombre: 'Dashboard', icono: 'M6 19v-7M12 19V5M18 19v-10' },
] as const;

export function App() {
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number]['id']>('apuntar');
  const [apuntes, setApuntes] = useState<Apunte[]>([]);
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [error, setError] = useState(false);

  const refrescar = useCallback(async () => setApuntes(await leerTodos()), []);

  useEffect(() => {
    refrescar().catch(() => setError(true));
    // Pide a Safari que no borre los datos si falta espacio.
    navigator.storage?.persist?.();
  }, [refrescar]);

  const tocaCopia = avisoDeCopia(apuntes) !== undefined;

  return (
    <div className="app">
      {error && (
        <p className="error" role="alert">
          No se pueden leer los datos guardados. Cierra la app y vuelve a abrirla.
        </p>
      )}
      {/* Siempre montada: así no se pierde el importe a medias al cambiar de pestaña. */}
      <Apuntar visible={pestana === 'apuntar'} apuntes={apuntes} refrescar={refrescar} />
      {pestana === 'datos' && (
        <Datos apuntes={apuntes} filtros={filtros} setFiltros={setFiltros} refrescar={refrescar} />
      )}
      {pestana === 'dashboard' && (
        <Dashboard
          apuntes={apuntes}
          verCategoria={(periodo, tipo, categoria) => {
            setFiltros({ ...SIN_FILTROS, periodo, tipo, categoria });
            setPestana('datos');
          }}
        />
      )}
      <nav className="pestanas" aria-label="Secciones">
        {PESTANAS.map((p) => (
          <Boton
            key={p.id}
            aria-current={pestana === p.id ? 'page' : undefined}
            onClick={() => setPestana(p.id)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={p.icono} />
            </svg>
            {p.nombre}
            {p.id === 'datos' && tocaCopia && <i role="img" aria-label="Toca hacer copia" />}
          </Boton>
        ))}
      </nav>
    </div>
  );
}
