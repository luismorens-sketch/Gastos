import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Boton } from './Boton';
import { useCategorias } from './categorias';
import { iconoDe, useIconos } from './iconos';
import { borrar, guardar } from './almacen';
import { claveDia, diaCorto, enDia, sumarDias } from './fechas';
import { aCentimos, aTexto, formatear, mostrarTecleado, pulsar, type Tecla } from './importe';
import { despedir, sacudir } from './movimiento';
import { nombre, OTROS, partes, ultimoMetido, type Apunte, type Tipo } from './modelo';

// Cuatro columnas; Guardar ocupa las tres filas de debajo de Borrar.
const TECLAS: Tecla[] = ['1', '2', '3', 'borrar', '4', '5', '6', '7', '8', '9', ',', '0'];

const esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
// Chrome, Firefox, Edge y la app de Google en iOS se identifican así.
const otroNavegador = /CriOS|FxiOS|EdgiOS|GSA/.test(navigator.userAgent);
const instalada = matchMedia('(display-mode: standalone)').matches;

interface Props {
  visible: boolean;
  /** Todos los apuntes, del más reciente al más antiguo. */
  apuntes: Apunte[];
  refrescar: () => Promise<void>;
}

export function Apuntar({ visible, apuntes, refrescar }: Props) {
  const ultimo = useMemo(() => ultimoMetido(apuntes), [apuntes]);
  const total = apuntes.length;
  const [tipo, setTipo] = useState<Tipo>('gasto');
  const [texto, setTexto] = useState('');
  const lista = useCategorias()[tipo];
  const iconos = useIconos();
  const [elegida, setCategoria] = useState<string>();
  /** Si la han renombrado o borrado mientras tanto, hay que volver a elegir. */
  const categoria = elegida && lista.includes(elegida) ? elegida : undefined;
  /** Texto libre de Otros. */
  const [detalle, setDetalle] = useState('');
  const [hoy, setHoy] = useState(() => claveDia(new Date()));
  /** Sin valor es hoy, para que no se quede en ayer si la app sigue abierta a medianoche. */
  const [elegido, setElegido] = useState<string>();
  /** El último día sacado del calendario queda a mano, por si hay varios gastos de ese día. */
  const [delCalendario, setDelCalendario] = useState<string>();
  const [recienGuardado, setRecienGuardado] = useState(false);
  const [aviso, setAviso] = useState('');
  const [campo, setCampo] = useState<'detalle' | 'nota'>('detalle');
  const [verAyuda, setVerAyuda] = useState(esIphone && !instalada);
  const dialogo = useRef<HTMLDialogElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const cifra = useRef<HTMLOutputElement>(null);
  const botones = useRef<HTMLElement>(null);
  const ocupado = useRef(false);

  const teclear = useCallback((tecla: Tecla) => {
    setTexto((t) => pulsar(t, tecla));
    setAviso('');
    setRecienGuardado(false);
  }, []);

  useEffect(() => {
    const ponerHoy = () => setHoy(claveDia(new Date()));
    document.addEventListener('visibilitychange', ponerHoy);
    return () => document.removeEventListener('visibilitychange', ponerHoy);
  }, []);

  const dia = elegido ?? hoy;
  const recientes = [-3, -2, -1, 0].map((n) => sumarDias(hoy, n));
  const dias =
    delCalendario && !recientes.includes(delCalendario)
      ? [delCalendario, ...recientes.slice(1)]
      : recientes;

  const elegirDia = (nuevo: string) => setElegido(nuevo === hoy ? undefined : nuevo);

  useEffect(() => {
    if (!visible) return;
    const alPulsar = (e: KeyboardEvent) => {
      if (dialogo.current?.open || e.metaKey || e.ctrlKey) return;
      if (/^\d$/.test(e.key)) teclear(e.key as Tecla);
      else if (e.key === ',' || e.key === '.') teclear(',');
      else if (e.key === 'Backspace') teclear('borrar');
    };
    addEventListener('keydown', alPulsar);
    return () => removeEventListener('keydown', alPulsar);
  }, [teclear, visible]);

  const cambiarTipo = (nuevo: Tipo) => {
    if (nuevo === tipo) return;
    setTipo(nuevo);
    setCategoria(undefined);
    setDetalle('');
    setAviso('');
  };

  /** Evita apuntes dobles y avisa si el iPhone no deja escribir. */
  const conDatos = async (accion: () => Promise<void>) => {
    if (ocupado.current) return;
    ocupado.current = true;
    try {
      await accion();
      await refrescar();
    } catch {
      setAviso('No se ha podido guardar. Vuelve a intentarlo.');
    } finally {
      ocupado.current = false;
    }
  };

  const listo = aCentimos(texto) > 0 && categoria !== undefined;

  const apuntar = () => {
    if (aCentimos(texto) === 0) {
      sacudir(cifra.current);
      return setAviso('Escribe el importe');
    }
    if (!categoria) {
      sacudir(botones.current);
      return setAviso('Elige una categoría');
    }
    return conDatos(async () => {
      const ahora = new Date();
      await guardar({
        id: crypto.randomUUID(),
        tipo,
        centimos: aCentimos(texto),
        fecha: enDia(elegido ?? claveDia(ahora), ahora),
        creado: ahora.toISOString(),
        categoria,
        ...(categoria === OTROS && detalle && { detalle }),
      });
      setTexto('');
      setCategoria(undefined);
      setDetalle('');
      setTipo('gasto');
      setElegido(undefined);
      setHoy(claveDia(ahora));
      setRecienGuardado(true);
      setAviso(elegido ? `✓ Guardado: ${diaCorto(elegido, hoy)}` : '✓ Guardado');
    });
  };

  /** Devuelve el apunte a la pantalla para corregirlo y guardarlo otra vez. */
  const deshacer = () =>
    conDatos(async () => {
      if (!ultimo) return;
      await borrar(ultimo.id);
      setTipo(ultimo.tipo);
      elegirDia(claveDia(new Date(ultimo.fecha)));
      setTexto(aTexto(ultimo.centimos));
      setCategoria(ultimo.categoria);
      setDetalle(ultimo.detalle ?? '');
      setRecienGuardado(false);
      setAviso('');
    });

  // showModal y focus van en el mismo toque para que iOS saque el teclado.
  const pedirTexto = (que: 'detalle' | 'nota', valor = '') => {
    setCampo(que);
    dialogo.current!.showModal();
    entrada.current!.value = valor;
    entrada.current!.focus();
  };

  const tocarCategoria = (nueva: string) => {
    // Otros ya seleccionado: el segundo toque es para escribir de qué se trata.
    if (nueva === OTROS && categoria === OTROS) return pedirTexto('detalle', detalle);
    setCategoria(nueva);
    setAviso('');
    setRecienGuardado(false);
  };

  const alEnviar = () => {
    const valor = entrada.current!.value.trim();
    despedir(dialogo.current!);
    if (campo === 'detalle') setDetalle(valor);
    else if (ultimo) conDatos(() => guardar({ ...ultimo, nota: valor || undefined }));
  };

  return (
    <main className={`apuntar ${tipo}`} hidden={!visible}>
      <header className="cabecera">
        <div className="tipos" role="group" aria-label="Tipo de apunte">
          {(['gasto', 'ingreso'] as const).map((t) => (
            <Boton key={t} aria-pressed={tipo === t} onClick={() => cambiarTipo(t)}>
              {t === 'gasto' ? 'Gasto' : 'Ingreso'}
            </Boton>
          ))}
        </div>
        <output
          ref={cifra}
          className={`importe${texto.length > 7 ? ' largo' : ''}${texto ? '' : ' vacio'}`}
        >
          {/* Una pieza por cifra: solo se anima la que se acaba de teclear. */}
          {[...mostrarTecleado(texto)].map((c, i) => (
            <span key={texto ? i : `vacio${i}`}>{c}</span>
          ))}{' '}
          €
        </output>
        <p className="aviso" role="status">
          {aviso && <span key={aviso}>{aviso}</span>}
        </p>
        <div className="dias" role="group" aria-label="Fecha del apunte">
          <label className="calendario">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9h16M8 3v4M16 3v4M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
            </svg>
            <input
              type="date"
              aria-label="Otra fecha"
              value={dia}
              max={hoy}
              onClick={(e) => {
                // En iOS se abre solo; en el ordenador hay que pedirlo.
                if (!esIphone) e.currentTarget.showPicker?.();
              }}
              onChange={(e) => {
                const nuevo = e.target.value;
                if (!nuevo || nuevo > hoy) return;
                elegirDia(nuevo);
                setDelCalendario(nuevo);
              }}
            />
          </label>
          {dias.map((d) => (
            <Boton key={d} aria-pressed={d === dia} onClick={() => elegirDia(d)}>
              {diaCorto(d, hoy)}
            </Boton>
          ))}
        </div>
      </header>

      {verAyuda ? (
        <aside className="ayuda">
          <p>
            <b>Instálala antes de empezar.</b> Lo que apuntes en el navegador no pasa a la app.
          </p>
          <ol>
            {otroNavegador && (
              <li>
                Abre esta página en <b>Safari</b>.
              </li>
            )}
            <li>
              Mantén pulsada la dirección de la página y toca <b>Compartir</b>. También está al
              principio del menú de la barra de direcciones.
            </li>
            <li>
              Baja hasta <b>Añadir a pantalla de inicio</b>. Si no sale, añádela con{' '}
              <b>Editar acciones</b>, al final de esa lista.
            </li>
            <li>
              Deja activado <b>Abrir como app web</b> y toca <b>Añadir</b>.
            </li>
          </ol>
          <Boton onClick={() => setVerAyuda(false)}>Entendido</Boton>
        </aside>
      ) : (
        <>
          <section key={tipo} ref={botones} className={`categorias${lista.length > 6 ? ' tres' : ''}`} aria-label="Categorías">
            {lista.map((c) => {
              const { principal, parentesis } = partes(c);
              return (
                <Boton
                  key={c}
                  className={c === OTROS ? 'otros' : undefined}
                  aria-pressed={categoria === c}
                  onClick={() => tocarCategoria(c)}
                >
                  <i className="icono" aria-hidden="true">
                    {iconoDe(iconos, tipo, c)}
                  </i>
                  <span className="rotulo">
                    <span>{principal}</span>
                    {parentesis && <small> {parentesis}</small>}
                  </span>
                  {c === OTROS && categoria === OTROS && (
                    <small className="aparece">{detalle || '+ Añadir texto'}</small>
                  )}
                </Boton>
              );
            })}
          </section>

          <section className="teclado" aria-label="Teclado">
            {TECLAS.map((t) => (
              <Boton
                key={t}
                className={t === '0' ? 'cero' : undefined}
                onClick={() => teclear(t)}
                aria-label={t === 'borrar' ? 'Borrar' : undefined}
              >
                {t === 'borrar' ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9 5.5h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9L3 12zM11.5 9.5l5 5M16.5 9.5l-5 5" />
                  </svg>
                ) : (
                  t
                )}
              </Boton>
            ))}
            <Boton className={listo ? 'guardar listo' : 'guardar'} onClick={apuntar}>
              Guardar
            </Boton>
          </section>

          <footer className={`ultimo${recienGuardado ? ' nuevo' : ''}`}>
            {ultimo ? (
              <>
                <div className="ficha" role="status">
                  <strong key={ultimo.id}>
                    {recienGuardado && '✓ '}
                    {ultimo.tipo === 'ingreso' && '+'}
                    {formatear(ultimo.centimos)} · {nombre(ultimo)}
                  </strong>
                  <small>
                    {diaCorto(claveDia(new Date(ultimo.fecha)), hoy)} ·{' '}
                    {ultimo.nota || `${total} ${total === 1 ? 'apunte' : 'apuntes'}`}
                  </small>
                </div>
                <Boton onClick={() => pedirTexto('nota', ultimo.nota)}>Nota</Boton>
                <Boton onClick={deshacer}>Deshacer</Boton>
              </>
            ) : (
              <p>Aquí verás el último apunte guardado.</p>
            )}
          </footer>
        </>
      )}

      <dialog ref={dialogo} aria-labelledby="titulo-dialogo">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            alEnviar();
          }}
        >
          <label id="titulo-dialogo" htmlFor="texto-libre">
            {campo === 'detalle' ? '¿De qué se trata? (opcional)' : 'Nota del último apunte'}
          </label>
          <input id="texto-libre" ref={entrada} maxLength={80} autoComplete="off" enterKeyHint="done" />
          <div>
            <Boton type="button" onClick={() => despedir(dialogo.current!)}>
              Cancelar
            </Boton>
            <Boton type="submit" className="principal">
              {campo === 'detalle' ? 'Aceptar' : 'Guardar'}
            </Boton>
          </div>
        </form>
      </dialog>
    </main>
  );
}
