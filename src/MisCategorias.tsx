import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { guardarVarios } from './almacen';
import { Boton } from './Boton';
import {
  guardarCategorias,
  LARGO,
  limpiarNombre,
  MAXIMO,
  problemaDe,
  renombrados,
  useCategorias,
} from './categorias';
import { CATALOGO, conIcono, guardarIconos, iconoDe, sugerido, useIconos } from './iconos';
import { cuantos, OTROS, type Apunte, type Tipo } from './modelo';
import { despedir } from './movimiento';

interface Props {
  apuntes: Apunte[];
  cerrar: () => void;
  refrescar: () => Promise<void>;
}

/** Lo que se está editando: una categoría, o una nueva si no tiene nombre. */
interface Edicion {
  actual?: string;
  borrando?: boolean;
}

/** Los datos de una fila que se está arrastrando. */
interface Arrastre {
  categoria: string;
  desde: number;
  hasta: number;
  /** Lo que se ha movido el dedo. */
  dy: number;
  /** De una fila a la siguiente. */
  alto: number;
  soltada: boolean;
}

/** Lo mismo que tarda en colocarse en estilos.css. */
const COLOCAR = 180;

export function MisCategorias({ apuntes, cerrar, refrescar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const filas = useRef<HTMLUListElement>(null);
  const inicioY = useRef(0);
  const todas = useCategorias();
  const [tipo, setTipo] = useState<Tipo>('gasto');
  const [edicion, setEdicion] = useState<Edicion>();
  const iconos = useIconos();
  const [nombre, setNombre] = useState('');
  /** Sin valor, el que se sugiere por el nombre mientras se escribe. */
  const [elegido, setElegido] = useState<string>();
  const catalogo = useRef<HTMLElement>(null);
  const [destino, setDestino] = useState(OTROS);
  const [error, setError] = useState('');
  const [arrastre, setArrastre] = useState<Arrastre>();

  useEffect(() => dialogo.current!.showModal(), []);

  // Al abrir una categoría, su icono está a la vista en el catálogo.
  useEffect(() => {
    const caja = catalogo.current;
    const suyo = caja?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (caja && suyo) caja.scrollTop = suyo.offsetTop - caja.clientHeight / 2 + suyo.offsetHeight / 2;
  }, [edicion]);

  const icono = elegido ?? sugerido(nombre);

  const lista = todas[tipo];
  const suyas = lista.filter((c) => c !== OTROS);

  const usos = (c: string) => apuntes.filter((a) => a.tipo === tipo && a.categoria === c).length;

  const editar = (actual?: string) => {
    setEdicion({ actual });
    setNombre(actual ?? '');
    setElegido(actual && iconoDe(iconos, tipo, actual));
    setDestino(OTROS);
    setError('');
  };

  /** Primero los apuntes y luego la lista: si algo falla, no se pierde ninguna categoría. */
  const aplicar = async (nuevas: string[], cambiados: Apunte[], nueva?: string) => {
    try {
      if (cambiados.length) await guardarVarios(cambiados);
      guardarCategorias({ ...todas, [tipo]: nuevas });
      guardarIconos({
        ...iconos,
        [tipo]: conIcono(iconos[tipo], edicion?.actual, nueva, icono),
      });
      await refrescar();
      setEdicion(undefined);
    } catch {
      setError('No se ha podido guardar. Vuelve a intentarlo.');
    }
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!edicion) return;
    const { actual, borrando } = edicion;
    if (borrando && actual) {
      return aplicar(
        suyas.filter((c) => c !== actual),
        renombrados(apuntes, tipo, actual, destino),
      );
    }
    const nuevo = limpiarNombre(nombre);
    const problema = problemaDe(nuevo, lista, actual);
    if (problema) return setError(problema);
    if (!actual) return aplicar([...suyas, nuevo], [], nuevo);
    return aplicar(
      suyas.map((c) => (c === actual ? nuevo : c)),
      nuevo === actual ? [] : renombrados(apuntes, tipo, actual, nuevo),
      nuevo,
    );
  };

  const mover = (c: string, hasta: number) => {
    const nuevas = suyas.filter((x) => x !== c);
    nuevas.splice(Math.max(0, Math.min(nuevas.length, hasta)), 0, c);
    return nuevas;
  };

  const empezarArrastre = (e: PointerEvent<HTMLElement>, categoria: string, desde: number) => {
    if (arrastre || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [primera, segunda] = filas.current!.children as unknown as HTMLElement[];
    const alto = segunda ? segunda.offsetTop - primera.offsetTop : primera.offsetHeight;
    inicioY.current = e.clientY;
    setArrastre({ categoria, desde, hasta: desde, dy: 0, alto, soltada: false });
  };

  const arrastrar = (e: PointerEvent) => {
    if (!arrastre || arrastre.soltada) return;
    const { desde, alto } = arrastre;
    const ultima = suyas.length - 1;
    // Sin salirse de la lista más de media fila.
    const dy = Math.max(
      -(desde + 0.5) * alto,
      Math.min((ultima - desde + 0.5) * alto, e.clientY - inicioY.current),
    );
    const hasta = Math.max(0, Math.min(ultima, desde + Math.round(dy / alto)));
    setArrastre({ ...arrastre, dy, hasta });
  };

  const soltar = () => {
    if (!arrastre || arrastre.soltada) return;
    const { categoria, desde, hasta, alto } = arrastre;
    setArrastre({ ...arrastre, dy: (hasta - desde) * alto, soltada: true });
    setTimeout(() => {
      guardarCategorias({ ...todas, [tipo]: mover(categoria, hasta) });
      setArrastre(undefined);
    }, COLOCAR);
  };

  /** Durante el arrastre las filas no cambian de sitio, solo se desplazan a la vista. */
  const desplazamiento = (i: number): string | undefined => {
    if (!arrastre) return;
    const { desde, hasta, dy, alto } = arrastre;
    if (i === desde) return `translateY(${dy}px)`;
    if (i > desde && i <= hasta) return `translateY(${-alto}px)`;
    if (i < desde && i >= hasta) return `translateY(${alto}px)`;
    return 'none';
  };

  const conFlechas = (e: KeyboardEvent, c: string) => {
    const paso = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!paso) return;
    e.preventDefault();
    guardarCategorias({ ...todas, [tipo]: mover(c, suyas.indexOf(c) + paso) });
  };

  const afectados = edicion?.actual ? usos(edicion.actual) : 0;

  return (
    <dialog
      ref={dialogo}
      className={`editar mis-categorias ${tipo}`}
      onClose={cerrar}
      aria-labelledby="titulo-categorias"
    >
      <h2 id="titulo-categorias">
        {!edicion
          ? 'Categorías'
          : edicion.borrando
            ? `Borrar «${edicion.actual}»`
            : edicion.actual
              ? 'Cambiar categoría'
              : tipo === 'gasto'
                ? 'Nueva categoría de gastos'
                : 'Nueva categoría de ingresos'}
      </h2>

      {edicion ? (
        <form key={edicion.borrando ? 'borrar' : 'editar'} className="aparece" onSubmit={enviar}>
          {!edicion.borrando ? (
            <>
              <div className="con-icono">
                <i key={icono} className="icono" aria-hidden="true">
                  {icono}
                </i>
                <label>
                  Nombre
                  <input
                    autoFocus
                    maxLength={LARGO}
                    autoComplete="off"
                    enterKeyHint="done"
                    value={nombre}
                    onKeyDown={(e) => {
                      // Esconde el teclado, que tapa el catálogo, en vez de guardar sin haberlo visto.
                      if (e.key !== 'Enter') return;
                      e.preventDefault();
                      e.currentTarget.blur();
                    }}
                    onChange={(e) => {
                      setNombre(e.target.value);
                      setError('');
                    }}
                  />
                </label>
              </div>
              <section ref={catalogo} className="catalogo" aria-label="Icono">
                {CATALOGO.map(({ grupo, iconos }) => (
                  <Fragment key={grupo}>
                    <h3>{grupo}</h3>
                    {iconos.map((i) => (
                      <Boton key={i} aria-pressed={i === icono} onClick={() => setElegido(i)}>
                        {i}
                      </Boton>
                    ))}
                  </Fragment>
                ))}
              </section>
              <p>Si pones algo entre paréntesis al final, en el botón sale debajo y más pequeño.</p>
              {afectados > 0 && <p>El nombre cambiará también en {cuantos(afectados)}.</p>}
            </>
          ) : afectados > 0 ? (
            <label>
              {afectados === 1 ? '¿A dónde paso su apunte?' : `¿A dónde paso sus ${afectados} apuntes?`}
              <select value={destino} onChange={(e) => setDestino(e.target.value)}>
                {lista
                  .filter((c) => c !== edicion.actual)
                  .map((c) => (
                    <option key={c}>{c}</option>
                  ))}
              </select>
            </label>
          ) : (
            <p>No tiene ningún apunte.</p>
          )}
          {edicion.borrando && afectados > 0 && destino === OTROS && (
            <p>En Otros, «{edicion.actual}» se conserva como texto.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <div>
            <Boton onClick={() => (edicion.borrando ? editar(edicion.actual) : setEdicion(undefined))}>
              Volver
            </Boton>
            <Boton type="submit" className={edicion.borrando ? 'peligro' : 'principal'}>
              {edicion.borrando ? 'Borrar' : 'Guardar'}
            </Boton>
          </div>
          {edicion.actual && !edicion.borrando && (
            <Boton className="borrar" onClick={() => setEdicion({ ...edicion, borrando: true })}>
              Borrar categoría
            </Boton>
          )}
        </form>
      ) : (
        <div className="contenido aparece">
          <div className="tipos claro" role="group" aria-label="Tipo de categorías">
            {(['gasto', 'ingreso'] as const).map((t) => (
              <Boton key={t} aria-pressed={tipo === t} onClick={() => setTipo(t)}>
                {t === 'gasto' ? 'Gastos' : 'Ingresos'}
              </Boton>
            ))}
          </div>
          <ul key={tipo} ref={filas} className={arrastre ? 'ordenable moviendo' : 'ordenable'}>
            {suyas.map((c, i) => (
              <li
                key={c}
                className={
                  arrastre?.categoria === c
                    ? arrastre.soltada
                      ? 'arrastrada soltada'
                      : 'arrastrada'
                    : undefined
                }
                style={{ transform: desplazamiento(i) }}
              >
                <Boton onClick={() => editar(c)}>
                  <i className="icono" aria-hidden="true">
                    {iconoDe(iconos, tipo, c)}
                  </i>
                  <span>{c}</span>
                  <small>{usos(c) || ''}</small>
                </Boton>
                <span
                  className="asa"
                  role="button"
                  tabIndex={0}
                  aria-label={`Mover ${c}. Usa las flechas arriba y abajo`}
                  onPointerDown={(e) => empezarArrastre(e, c, i)}
                  onPointerMove={arrastrar}
                  onPointerUp={soltar}
                  onPointerCancel={soltar}
                  onKeyDown={(e) => conFlechas(e, c)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 9h14M5 15h14" />
                  </svg>
                </span>
              </li>
            ))}
          </ul>
          <p>
            Toca una para cambiarla y arrastra las rayas para ordenarlas. Otros va siempre al final.
          </p>
          {error && <p role="alert">{error}</p>}
          <Boton className="anadir" disabled={suyas.length >= MAXIMO} onClick={() => editar()}>
            {suyas.length >= MAXIMO ? `Máximo ${MAXIMO}, además de Otros` : 'Añadir categoría'}
          </Boton>
          <Boton onClick={() => despedir(dialogo.current!)}>Cerrar</Boton>
        </div>
      )}
    </dialog>
  );
}
