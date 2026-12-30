import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { Boton } from './Boton';
import { useCategorias } from './categorias';
import { iconoDe, useIconos } from './iconos';
import { useColores } from './colores';
import { MisCategorias } from './MisCategorias';
import { MisColores } from './MisColores';
import { borrarVarios, guardarVarios } from './almacen';
import { CambiarCategoria } from './CambiarCategoria';
import { Ajustes } from './Ajustes';
import { anotarCopia, avisoDeCopia, posponerAviso } from './avisoCopia';
import { crearCopia } from './copia';
import { Editar } from './Editar';
import { entregar } from './entregar';
import { Importar } from './Importar';
import type { Hoja } from './hojas';
import { claveDia, claveMes, nombreDia, nombreMes } from './fechas';
import { filtrar, ORDENES, PERIODOS, resumen, SIN_FILTROS, type Filtros, type Orden } from './filtros';
import { formatear } from './importe';
import { desvanecer, despedir, useRecolocar } from './movimiento';
import { Plegable } from './Plegable';
import { conSigno, cuantos, nombre, partes, type Apunte } from './modelo';

const POR_PAGINA = 100;
/** Milisegundos hasta que dejar pulsado un apunte lo selecciona. */
const PULSACION_LARGA = 400;

const LUPA = 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM15.2 15.2L20 20';
const EMBUDO = 'M4 5h16l-6.2 7.4V19l-3.6-2v-4.6z';
const ENGRANAJE =
  'M10.3 5.1L10.6 2.5L13.4 2.5L13.7 5.1L15.7 5.9L17.7 4.3L19.7 6.3L18.1 8.3L18.9 10.3L21.5 10.6L21.5 13.4L18.9 13.7L18.1 15.7L19.7 17.7L17.7 19.7L15.7 18.1L13.7 18.9L13.4 21.5L10.6 21.5L10.3 18.9L8.3 18.1L6.3 19.7L4.3 17.7L5.9 15.7L5.1 13.7L2.5 13.4L2.5 10.6L5.1 10.3L5.9 8.3L4.3 6.3L6.3 4.3L8.3 5.9zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z';

const icono = (trazo: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={trazo} />
  </svg>
);

/** Al levantar el dedo llega un toque, y debajo puede haber ya otro botón: se descarta. */
function descartarToque() {
  const descartar = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const levantado = new AbortController();
  document.addEventListener('click', descartar, { capture: true });
  for (const fin of ['pointerup', 'pointercancel']) {
    window.addEventListener(
      fin,
      () => {
        levantado.abort();
        setTimeout(() => document.removeEventListener('click', descartar, { capture: true }), 80);
      },
      { capture: true, signal: levantado.signal },
    );
  }
}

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
  const [exportando, setExportando] = useState<'todo' | 'seleccion'>();
  const [recategorizando, setRecategorizando] = useState(false);
  const categorias = useCategorias();
  const iconos = useIconos();
  const colores = useColores();
  const [viendoColores, setViendoColores] = useState(false);
  const [viendoCategorias, setViendoCategorias] = useState(false);
  const [importando, setImportando] = useState<{ archivo: string; hojas: Hoja[] }>();
  /** Lo último que se hizo con varios, y cómo volver atrás. */
  const [hecho, setHecho] = useState<{ texto: string; deshacer: () => Promise<void> }>();
  const [error, setError] = useState('');
  const [buscando, setBuscando] = useState(filtros.texto !== '');
  const [filtrando, setFiltrando] = useState(false);
  const busqueda = useRef<HTMLInputElement>(null);
  const confirmacion = useRef<HTMLDialogElement>(null);
  const filas = useRef<HTMLUListElement>(null);
  const pulsacion = useRef({ espera: 0, x: 0, y: 0 });

  const cambiar = (cambio: Partial<Filtros>) => {
    setFiltros({ ...filtros, ...cambio });
    setLimite(POR_PAGINA);
  };

  const alternarBusqueda = () => {
    // Pintarla y enfocarla en el mismo toque: si no, iOS no saca el teclado.
    flushSync(() => setBuscando(!buscando));
    if (!buscando) busqueda.current?.focus({ preventScroll: true });
    // Escondida no puede seguir filtrando sin que se vea.
    else if (filtros.texto) cambiar({ texto: '' });
  };

  const lista = useMemo(() => filtrar(apuntes, filtros), [apuntes, filtros]);
  const visibles = useMemo(() => lista.slice(0, limite), [lista, limite]);
  useRecolocar(filas, visibles);
  // Solo cuentan los que se ven: un filtro nunca deja marcados ocultos que se borren sin querer.
  const seleccion = marcados ? lista.filter((a) => marcados.has(a.id)) : [];
  const todos = lista.length > 0 && seleccion.length === lista.length;

  const marcar = (id: string) => {
    const nuevos = new Set(marcados);
    if (!nuevos.delete(id)) nuevos.add(id);
    setMarcados(nuevos);
  };

  const empezarPulsacion = (e: PointerEvent<HTMLElement>, id: string) => {
    clearTimeout(pulsacion.current.espera);
    const fila = e.currentTarget;
    pulsacion.current = {
      x: e.clientX,
      y: e.clientY,
      espera: window.setTimeout(() => {
        descartarToque();
        setHecho(undefined);
        setMarcados(new Set([id]));
        // La barra que aparece abajo podría taparlo.
        setTimeout(() => fila.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 300);
      }, PULSACION_LARGA),
    };
  };
  const cortarPulsacion = () => clearTimeout(pulsacion.current.espera);
  const moverPulsacion = (e: PointerEvent) => {
    const { x, y } = pulsacion.current;
    if (Math.hypot(e.clientX - x, e.clientY - y) > 10) cortarPulsacion();
  };

  const tocar = (a: Apunte) => {
    if (marcados) return marcar(a.id);
    // Deshacer después de editar pisaría lo editado.
    setHecho(undefined);
    setEditando(a);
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

  const borrarSeleccion = async () => {
    if (!(await despedir(confirmacion.current!))) return;
    return conDatos(async () => {
      const mostrar = await desvanecer(filas.current!.querySelectorAll('[aria-pressed="true"]'));
      await borrarVarios(seleccion.map((a) => a.id)).catch((e) => {
        mostrar();
        throw e;
      });
      const n = seleccion.length;
      setHecho({
        texto: `${cuantos(n)} ${n === 1 ? 'borrado' : 'borrados'}`,
        deshacer: () => guardarVarios(seleccion),
      });
      setMarcados(undefined);
    });
  };

  const recategorizar = (cambiados: Apunte[], categoria: string) => {
    setRecategorizando(false);
    return conDatos(async () => {
      await guardarVarios(cambiados);
      setHecho({
        texto: `${cuantos(cambiados.length)} en ${categoria}`,
        deshacer: () => guardarVarios(seleccion),
      });
      setMarcados(undefined);
    });
  };

  const importados = (nuevos: Apunte[]) => {
    const n = nuevos.length;
    setHecho({
      texto: `${cuantos(n)} ${n === 1 ? 'importado' : 'importados'}`,
      deshacer: () => borrarVarios(nuevos.map((a) => a.id)),
    });
  };

  const avisoCopia = avisoDeCopia(apuntes);

  const copiar = async () => {
    setError('');
    try {
      if (await entregar(crearCopia(apuntes, categorias, iconos, colores))) anotarCopia();
      await refrescar();
    } catch {
      setError('No se ha podido guardar la copia. Vuelve a intentarlo.');
    }
  };

  const deshacer = () =>
    conDatos(async () => {
      await hecho!.deshacer();
      setHecho(undefined);
    });

  const suma = (apuntes: Apunte[]) => apuntes.reduce((s, a) => s + conSigno(a), 0);
  const puesto = resumen(filtros);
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
              {apuntes.length > 0 && (
                <>
                  <Boton
                    className="redondo"
                    aria-label="Buscar"
                    aria-expanded={buscando}
                    onClick={alternarBusqueda}
                  >
                    {icono(LUPA)}
                  </Boton>
                  <Boton
                    className="redondo"
                    aria-label={puesto ? `Filtros: ${puesto}` : 'Filtros'}
                    aria-expanded={filtrando}
                    onClick={() => setFiltrando(!filtrando)}
                  >
                    {icono(EMBUDO)}
                    {puesto && <i />}
                  </Boton>
                </>
              )}
              <Boton className="redondo" aria-label="Ajustes" onClick={() => setExportando('todo')}>
                {icono(ENGRANAJE)}
              </Boton>
              {apuntes.length > 0 && (
                <Boton
                  className="elegir"
                  disabled={!marcados && lista.length === 0}
                  onClick={() => {
                    setMarcados(marcados ? undefined : new Set());
                    setHecho(undefined);
                  }}
                >
                  {marcados ? 'Cancelar' : 'Seleccionar'}
                </Boton>
              )}
            </div>
          </div>
          <Plegable abierto={buscando}>
            <input
              ref={busqueda}
              type="search"
              placeholder="Buscar"
              aria-label="Buscar en los apuntes"
              enterKeyHint="search"
              value={filtros.texto}
              onChange={(e) => cambiar({ texto: e.target.value })}
            />
          </Plegable>
        </header>

        <Plegable abierto={Boolean(avisoCopia) && !marcados}>
          <div className="aviso-copia">
            <p>
              <b>{avisoCopia}</b> Si pierdes el iPhone sin una copia al día, pierdes tus apuntes.
            </p>
            <div className="botones">
              <Boton
                onClick={() => {
                  posponerAviso();
                  refrescar();
                }}
              >
                Mañana
              </Boton>
              <Boton className="principal" onClick={copiar}>
                Guardar copia
              </Boton>
            </div>
          </div>
        </Plegable>

        <section className="filtros" aria-label="Filtros">
          <Plegable abierto={filtrando}>
            <div className="panel">
              <div className="tipos claro" role="group" aria-label="Tipo">
                {(['todos', 'gasto', 'ingreso'] as const).map((t) => (
                  <Boton
                    key={t}
                    aria-pressed={filtros.tipo === t}
                    onClick={() => cambiar({ tipo: t, categoria: '' })}
                  >
                    {{ todos: 'Todos', gasto: 'Gastos', ingreso: 'Ingresos' }[t]}
                  </Boton>
                ))}
              </div>
              <div className="selectores">
                <select
                  aria-label="Periodo"
                  className={filtros.periodo === 'todo' ? '' : 'activo'}
                  value={filtros.periodo}
                  onChange={(e) => cambiar({ periodo: e.target.value })}
                >
                  {Object.entries(PERIODOS).map(([valor, texto]) => (
                    <option key={valor} value={valor}>
                      {texto}
                    </option>
                  ))}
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
                  {opciones(tipos.flatMap((t) => categorias[t])).map((c) => (
                    <option key={c} value={c}>
                      {iconoDe(iconos, tipos.find((t) => categorias[t].includes(c)) ?? 'gasto', c)} {c}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Orden"
                  value={filtros.orden}
                  onChange={(e) => cambiar({ orden: e.target.value as Orden })}
                >
                  {Object.entries(ORDENES).map(([valor, texto]) => (
                    <option key={valor} value={valor}>
                      {texto}
                    </option>
                  ))}
                </select>
              </div>
              <Plegable abierto={filtros.periodo === 'fechas'}>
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
              </Plegable>
            </div>
          </Plegable>
          <div className="cuenta">
            <p role="status">
              {cuantos(lista.length)} · saldo{' '}
              <b>{formatear(suma(lista))}</b>
              {!filtrando && puesto && <small className="aparece">{puesto}</small>}
            </p>
            {hayFiltros && (
              <Boton className="aparece" onClick={() => cambiar({ ...SIN_FILTROS, orden: filtros.orden })}>
                Quitar filtros
              </Boton>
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
          <Boton className="mas" onClick={() => setExportando('todo')}>
            Importar datos
          </Boton>
        )}

        <ul ref={filas} className={marcados ? 'lista eligiendo' : 'lista'}>
          {visibles.map((a) => {
            const dia = claveDia(new Date(a.fecha));
            const cabecera = porDias && dia !== diaAnterior;
            diaAnterior = dia;
            const { principal, parentesis } = partes(a.categoria);
            return (
              <li key={a.id} data-id={a.id}>
                {cabecera && <h2>{nombreDia(dia)}</h2>}
                <Boton
                  className="fila"
                  aria-pressed={marcados ? marcados.has(a.id) : undefined}
                  onPointerDown={(e) => {
                    if (!marcados && e.isPrimary && e.button === 0) empezarPulsacion(e, a.id);
                  }}
                  onPointerMove={moverPulsacion}
                  onPointerUp={cortarPulsacion}
                  onPointerCancel={cortarPulsacion}
                  onPointerLeave={cortarPulsacion}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => tocar(a)}
                >
                  <svg className="casilla" viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="11" />
                    <path pathLength="1" d="M7 12.5l3.5 3.5L17 9" />
                  </svg>
                  <i className="icono" aria-hidden="true">
                    {iconoDe(iconos, a.tipo, a.categoria)}
                  </i>
                  <span>
                    <strong>{a.detalle ? nombre(a) : principal}</strong>
                    <small>
                      {[!a.detalle && parentesis, !porDias && nombreDia(dia), a.nota]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </span>
                  <b className={a.tipo}>
                    {a.tipo === 'ingreso' ? '+' : '−'}
                    {formatear(a.centimos)}
                  </b>
                </Boton>
              </li>
            );
          })}
        </ul>
        {lista.length > limite && (
          <Boton className="mas" onClick={() => setLimite(limite + POR_PAGINA)}>
            Ver más ({lista.length - limite})
          </Boton>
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

      <Plegable abierto={Boolean(marcados || hecho || error)}>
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
              <Boton
                onClick={() => setMarcados(todos ? new Set() : new Set(lista.map((a) => a.id)))}
              >
                {todos ? 'Desmarcar' : 'Marcar todos'}
              </Boton>
            ) : (
              <>
                {hecho && <Boton onClick={deshacer}>Deshacer</Boton>}
                <Boton
                  aria-label="Cerrar aviso"
                  onClick={() => {
                    setHecho(undefined);
                    setError('');
                  }}
                >
                  ✕
                </Boton>
              </>
            )}
          </div>
          {marcados && (
            <div className="botones">
              <Boton disabled={seleccion.length === 0} onClick={() => setRecategorizando(true)}>
                Categoría
              </Boton>
              <Boton disabled={seleccion.length === 0} onClick={() => setExportando('seleccion')}>
                Exportar
              </Boton>
              <Boton
                className="peligro"
                disabled={seleccion.length === 0}
                onClick={() => confirmacion.current!.showModal()}
              >
                Borrar
              </Boton>
            </div>
          )}
        </div>
      </Plegable>

      {exportando && (
        <Ajustes
          paraExcel={exportando === 'seleccion' ? seleccion : lista}
          todos={apuntes}
          conCopia={exportando === 'todo'}
          cerrar={() => setExportando(undefined)}
          verCategorias={() => {
            // Deshacer algo anterior traería de vuelta los nombres antiguos.
            setHecho(undefined);
            setViendoCategorias(true);
          }}
          verColores={() => setViendoColores(true)}
          importar={(archivo, hojas) => setImportando({ archivo, hojas })}
          refrescar={refrescar}
        />
      )}

      {viendoCategorias && (
        <MisCategorias
          apuntes={apuntes}
          cerrar={() => {
            setViendoCategorias(false);
            // Puede que la del filtro ya no se llame así.
            if (!opciones(tipos.flatMap((t) => categorias[t])).includes(filtros.categoria)) {
              cambiar({ categoria: '' });
            }
          }}
          refrescar={refrescar}
        />
      )}

      {viendoColores && <MisColores cerrar={() => setViendoColores(false)} />}

      {importando && (
        <Importar
          {...importando}
          apuntes={apuntes}
          cerrar={() => setImportando(undefined)}
          refrescar={refrescar}
          importados={importados}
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
          <Boton onClick={() => despedir(confirmacion.current!)}>Cancelar</Boton>
          <Boton className="peligro" onClick={borrarSeleccion}>
            Borrar
          </Boton>
        </div>
      </dialog>
    </>
  );
}
