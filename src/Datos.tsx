import { useMemo, useRef, useState } from 'react';
import { borrarVarios, guardarVarios } from './almacen';
import { CambiarCategoria } from './CambiarCategoria';
import { Editar } from './Editar';
import { Exportar } from './Exportar';
import { claveDia, claveMes, nombreDia, nombreMes } from './fechas';
import { filtrar, SIN_FILTROS, type Filtros, type Orden } from './filtros';
import { formatear } from './importe';
import { CATEGORIAS, conSigno, cuantos, nombre, type Apunte } from './modelo';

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
  /** Con valor, la lista está en modo selección. */
  const [marcados, setMarcados] = useState<ReadonlySet<string>>();
  const [exportando, setExportando] = useState(false);
  const [recategorizando, setRecategorizando] = useState(false);
  /** Lo último que se hizo con varios, con los apuntes como estaban antes. */
  const [hecho, setHecho] = useState<{ texto: string; previos: Apunte[] }>();
  const [error, setError] = useState('');
  const confirmacion = useRef<HTMLDialogElement>(null);

  const cambiar = (cambio: Partial<Filtros>) => {
    setFiltros({ ...filtros, ...cambio });
    setLimite(POR_PAGINA);
  };

  const lista = useMemo(() => filtrar(apuntes, filtros), [apuntes, filtros]);
  // Solo cuentan los que se ven: un filtro nunca deja marcados ocultos que se borren sin querer.
  const seleccion = marcados ? lista.filter((a) => marcados.has(a.id)) : [];
  const todos = lista.length > 0 && seleccion.length === lista.length;

  const marcar = (id: string) => {
    const nuevos = new Set(marcados);
    if (!nuevos.delete(id)) nuevos.add(id);
    setMarcados(nuevos);
  };

  const conDatos = async (accion: () => Promise<void>) => {
    setError('');
    try {
      await accion();
      await refrescar();
    } catch {
      setError('No se ha podido completar. Vuelve a intentarlo.');
    }
  };

  const borrarSeleccion = () => {
    confirmacion.current!.close();
    return conDatos(async () => {
      await borrarVarios(seleccion.map((a) => a.id));
      const n = seleccion.length;
      setHecho({ texto: `${cuantos(n)} ${n === 1 ? 'borrado' : 'borrados'}`, previos: seleccion });
      setMarcados(undefined);
    });
  };

  const recategorizar = (cambiados: Apunte[], categoria: string) => {
    setRecategorizando(false);
    return conDatos(async () => {
      await guardarVarios(cambiados);
      setHecho({ texto: `${cuantos(cambiados.length)} en ${categoria}`, previos: seleccion });
      setMarcados(undefined);
    });
  };

  const deshacer = () =>
    conDatos(async () => {
      await guardarVarios(hecho!.previos);
      setHecho(undefined);
    });

  const suma = (apuntes: Apunte[]) => apuntes.reduce((s, a) => s + conSigno(a), 0);
  const hayFiltros = Object.keys(SIN_FILTROS).some(
    (k) => k !== 'orden' && filtros[k as keyof Filtros] !== SIN_FILTROS[k as keyof Filtros],
  );

  // Las que haya en los apuntes también cuentan, por si alguna deja de estar en la lista.
  const opciones = (fijas: string[]) => [...new Set([...fijas, ...apuntes.map((a) => a.categoria)])];
  const tipos = filtros.tipo === 'todos' ? (['gasto', 'ingreso'] as const) : [filtros.tipo];
  const meses = [...new Set(apuntes.map((a) => claveMes(new Date(a.fecha))))];
  if (/^\d/.test(filtros.periodo) && !meses.includes(filtros.periodo)) meses.unshift(filtros.periodo);

  const porDias = filtros.orden === 'recientes' || filtros.orden === 'antiguos';
  let diaAnterior = '';

  return (
    <>
      <main className="vista">
        <header className="barra">
          <div className="titular">
            <h1>Datos</h1>
            <div>
              {!marcados && <button onClick={() => setExportando(true)}>Exportar</button>}
              {(marcados || lista.length > 0) && (
                <button
                  onClick={() => {
                    setMarcados(marcados ? undefined : new Set());
                    setHecho(undefined);
                  }}
                >
                  {marcados ? 'Cancelar' : 'Seleccionar'}
                </button>
              )}
            </div>
          </div>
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
                onClick={() => cambiar({ tipo: t, categoria: '' })}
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
              {opciones(tipos.flatMap((t) => CATEGORIAS[t])).map((c) => (
                <option key={c}>{c}</option>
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
              {cuantos(lista.length)} · saldo{' '}
              <b>{formatear(suma(lista))}</b>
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
        {apuntes.length === 0 && (
          <button className="mas" onClick={() => setExportando(true)}>
            Recuperar una copia de seguridad
          </button>
        )}

        <ul className="lista">
          {lista.slice(0, limite).map((a) => {
            const dia = claveDia(new Date(a.fecha));
            const cabecera = porDias && dia !== diaAnterior;
            diaAnterior = dia;
            return (
              <li key={a.id}>
                {cabecera && <h2>{nombreDia(dia)}</h2>}
                <button
                  className="fila"
                  aria-pressed={marcados ? marcados.has(a.id) : undefined}
                  onClick={() => {
                    if (marcados) return marcar(a.id);
                    // Deshacer después de editar pisaría lo editado.
                    setHecho(undefined);
                    setEditando(a);
                  }}
                >
                  {marcados && <i className="casilla">{marcados.has(a.id) && '✓'}</i>}
                  <span>
                    <strong>{nombre(a)}</strong>
                    <small>{[!porDias && nombreDia(dia), a.nota].filter(Boolean).join(' · ')}</small>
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

      {(marcados || hecho || error) && (
        <div className="acciones">
          <div>
            <p role="status">
              {error ||
                (!marcados ? (
                  hecho?.texto
                ) : seleccion.length === 0 ? (
                  'Toca los apuntes'
                ) : (
                  <>
                    {seleccion.length} de {lista.length} · suma <b>{formatear(suma(seleccion))}</b>
                  </>
                ))}
            </p>
            {marcados ? (
              <button
                onClick={() => setMarcados(todos ? new Set() : new Set(lista.map((a) => a.id)))}
              >
                {todos ? 'Desmarcar' : 'Marcar todos'}
              </button>
            ) : (
              <>
                {hecho && <button onClick={deshacer}>Deshacer</button>}
                <button
                  aria-label="Cerrar aviso"
                  onClick={() => {
                    setHecho(undefined);
                    setError('');
                  }}
                >
                  ✕
                </button>
              </>
            )}
          </div>
          {marcados && (
            <div className="botones">
              <button disabled={seleccion.length === 0} onClick={() => setRecategorizando(true)}>
                Categoría
              </button>
              <button disabled={seleccion.length === 0} onClick={() => setExportando(true)}>
                Exportar
              </button>
              <button
                className="peligro"
                disabled={seleccion.length === 0}
                onClick={() => confirmacion.current!.showModal()}
              >
                Borrar
              </button>
            </div>
          )}
        </div>
      )}

      {exportando && (
        <Exportar
          paraExcel={marcados ? seleccion : lista}
          todos={apuntes}
          conCopia={!marcados}
          cerrar={() => setExportando(false)}
          refrescar={refrescar}
        />
      )}

      {recategorizando && (
        <CambiarCategoria
          apuntes={seleccion}
          cerrar={() => setRecategorizando(false)}
          aplicar={recategorizar}
        />
      )}

      <dialog ref={confirmacion} className="confirmar" aria-labelledby="pregunta">
        <p id="pregunta">
          <b>¿Borrar {cuantos(seleccion.length)}?</b>
        </p>
        <div>
          <button onClick={() => confirmacion.current!.close()}>Cancelar</button>
          <button className="peligro" onClick={borrarSeleccion}>
            Borrar
          </button>
        </div>
      </dialog>
    </>
  );
}
