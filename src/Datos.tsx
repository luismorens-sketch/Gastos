import { useMemo, useState } from 'react';
import { Editar } from './Editar';
import { claveDia, claveMes, hora, nombreDia, nombreMes } from './fechas';
import { filtrar, SIN_FILTROS, type Filtros, type Orden } from './filtros';
import { formatear } from './importe';
import { CATEGORIAS, conSigno, nombre, PAGOS, type Apunte } from './modelo';

const POR_PAGINA = 100;

interface Props {
  apuntes: Apunte[];
  filtros: Filtros;
  setFiltros: (f: Filtros) => void;
  refrescar: () => Promise<void>;
}

export function Datos({ apuntes, filtros, setFiltros, refrescar }: Props) {
  const [limite, setLimite] = useState(POR_PAGINA);
  const [editando, setEditando] = useState<Apunte>();

  const cambiar = (cambio: Partial<Filtros>) => {
    setFiltros({ ...filtros, ...cambio });
    setLimite(POR_PAGINA);
  };

  const lista = useMemo(() => filtrar(apuntes, filtros), [apuntes, filtros]);
  const saldo = lista.reduce((s, a) => s + conSigno(a), 0);
  const hayFiltros = Object.keys(SIN_FILTROS).some(
    (k) => k !== 'orden' && filtros[k as keyof Filtros] !== SIN_FILTROS[k as keyof Filtros],
  );

  // Las que haya en los apuntes también cuentan, por si alguna deja de estar en la lista.
  const opciones = (fijas: string[], campo: 'categoria' | 'pago') => [
    ...new Set([...fijas, ...apuntes.map((a) => a[campo])]),
  ];
  const tipos = filtros.tipo === 'todos' ? (['gasto', 'ingreso'] as const) : [filtros.tipo];
  const meses = [...new Set(apuntes.map((a) => claveMes(new Date(a.fecha))))];
  if (/^\d/.test(filtros.periodo) && !meses.includes(filtros.periodo)) meses.unshift(filtros.periodo);

  const porDias = filtros.orden === 'recientes' || filtros.orden === 'antiguos';
  let diaAnterior = '';

  return (
    <main className="vista">
      <header className="barra">
        <h1>Datos</h1>
        <input
          type="search"
          placeholder="Buscar"
          aria-label="Buscar en los apuntes"
          enterKeyHint="search"
          value={filtros.texto}
          onChange={(e) => cambiar({ texto: e.target.value })}
        />
      </header>

      <section className="filtros" aria-label="Filtros">
        <div className="tipos claro" role="group" aria-label="Tipo">
          {(['todos', 'gasto', 'ingreso'] as const).map((t) => (
            <button
              key={t}
              aria-pressed={filtros.tipo === t}
              onClick={() => cambiar({ tipo: t, categoria: '', pago: '' })}
            >
              {{ todos: 'Todos', gasto: 'Gastos', ingreso: 'Ingresos' }[t]}
            </button>
          ))}
        </div>
        <div className="selectores">
          <select
            aria-label="Periodo"
            className={filtros.periodo === 'todo' ? '' : 'activo'}
            value={filtros.periodo}
            onChange={(e) => cambiar({ periodo: e.target.value })}
          >
            <option value="todo">Cualquier fecha</option>
            <option value="este-mes">Este mes</option>
            <option value="mes-pasado">Mes pasado</option>
            <option value="este-ano">Este año</option>
            <option value="fechas">Entre dos fechas</option>
            <optgroup label="Un mes">
              {meses.map((m) => (
                <option key={m} value={m}>
                  {nombreMes(m)}
                </option>
              ))}
            </optgroup>
          </select>
          <select
            aria-label="Categoría"
            className={filtros.categoria ? 'activo' : ''}
            value={filtros.categoria}
            onChange={(e) => cambiar({ categoria: e.target.value })}
          >
            <option value="">Categoría: todas</option>
            {opciones(tipos.flatMap((t) => CATEGORIAS[t]), 'categoria').map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Forma de pago"
            className={filtros.pago ? 'activo' : ''}
            value={filtros.pago}
            onChange={(e) => cambiar({ pago: e.target.value })}
          >
            <option value="">Pago: todos</option>
            {opciones(tipos.flatMap((t) => PAGOS[t]), 'pago').map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select
            aria-label="Orden"
            value={filtros.orden}
            onChange={(e) => cambiar({ orden: e.target.value as Orden })}
          >
            <option value="recientes">Más recientes</option>
            <option value="antiguos">Más antiguos</option>
            <option value="mayor">Mayor importe</option>
            <option value="menor">Menor importe</option>
          </select>
        </div>
        {filtros.periodo === 'fechas' && (
          <div className="rango">
            <label>
              Desde
              <input
                type="date"
                value={filtros.desde}
                max={filtros.hasta || undefined}
                onChange={(e) => cambiar({ desde: e.target.value })}
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                value={filtros.hasta}
                min={filtros.desde || undefined}
                onChange={(e) => cambiar({ hasta: e.target.value })}
              />
            </label>
          </div>
        )}
        <div className="cuenta">
          <p role="status">
            {lista.length} {lista.length === 1 ? 'apunte' : 'apuntes'} · saldo{' '}
            <b>{formatear(saldo)}</b>
          </p>
          {hayFiltros && (
            <button onClick={() => cambiar({ ...SIN_FILTROS, orden: filtros.orden })}>
              Quitar filtros
            </button>
          )}
        </div>
      </section>

      {lista.length === 0 && (
        <p className="vacia">
          {apuntes.length === 0
            ? 'Aún no hay apuntes. Los que guardes en Apuntar aparecerán aquí.'
            : 'Ningún apunte coincide con estos filtros.'}
        </p>
      )}

      <ul className="lista">
        {lista.slice(0, limite).map((a) => {
          const dia = claveDia(new Date(a.fecha));
          const cabecera = porDias && dia !== diaAnterior;
          diaAnterior = dia;
          return (
            <li key={a.id}>
              {cabecera && <h2>{nombreDia(dia)}</h2>}
              <button className="fila" onClick={() => setEditando(a)}>
                <span>
                  <strong>{nombre(a)}</strong>
                  <small>
                    {porDias ? hora(a.fecha) : nombreDia(dia)} · {a.pago}
                    {a.nota && ` · ${a.nota}`}
                  </small>
                </span>
                <b className={a.tipo}>
                  {a.tipo === 'ingreso' ? '+' : '−'}
                  {formatear(a.centimos)}
                </b>
              </button>
            </li>
          );
        })}
      </ul>
      {lista.length > limite && (
        <button className="mas" onClick={() => setLimite(limite + POR_PAGINA)}>
          Ver más ({lista.length - limite})
        </button>
      )}

      {editando && (
        <Editar
          key={editando.id}
          apunte={editando}
          cerrar={() => setEditando(undefined)}
          refrescar={refrescar}
        />
      )}
    </main>
  );
}
