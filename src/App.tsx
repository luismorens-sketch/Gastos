import { useCallback, useEffect, useRef, useState } from 'react';
import { borrar, guardar, resumen } from './datos';
import { aCentimos, aTexto, formatear, mostrarTecleado, pulsar, type Tecla } from './importe';
import { CATEGORIAS, OTROS, PAGOS, type Apunte, type Tipo } from './modelo';

const TECLAS: Tecla[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'borrar'];

const esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
// Chrome, Firefox, Edge y la app de Google en iOS se identifican así.
const otroNavegador = /CriOS|FxiOS|EdgiOS|GSA/.test(navigator.userAgent);
const instalada = matchMedia('(display-mode: standalone)').matches;

const leerPago = (tipo: Tipo) => {
  const guardado = localStorage.getItem(`pago-${tipo}`);
  return guardado && PAGOS[tipo].includes(guardado) ? guardado : PAGOS[tipo][0];
};

const nombre = (a: Apunte) => (a.detalle ? `${a.categoria}: ${a.detalle}` : a.categoria);

const cuando = (iso: string) => {
  const fecha = new Date(iso);
  const hora = fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const esHoy = fecha.toDateString() === new Date().toDateString();
  return `${esHoy ? 'Hoy' : fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}, ${hora}`;
};

export function App() {
  const [tipo, setTipo] = useState<Tipo>('gasto');
  const [texto, setTexto] = useState('');
  const [pago, setPago] = useState(() => leerPago('gasto'));
  const [ultimo, setUltimo] = useState<Apunte>();
  const [total, setTotal] = useState(0);
  const [recienGuardado, setRecienGuardado] = useState(false);
  const [aviso, setAviso] = useState('');
  const [campo, setCampo] = useState<'detalle' | 'nota'>('detalle');
  const [verAyuda, setVerAyuda] = useState(esIphone && !instalada);
  const dialogo = useRef<HTMLDialogElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const ocupado = useRef(false);

  const refrescar = useCallback(async () => {
    const r = await resumen();
    setUltimo(r.ultimo);
    setTotal(r.total);
  }, []);

  useEffect(() => {
    refrescar().catch(() => setAviso('No se pueden leer los datos guardados.'));
    // Pide a Safari que no borre los datos si falta espacio.
    navigator.storage?.persist?.();
  }, [refrescar]);

  const teclear = useCallback((tecla: Tecla) => {
    setTexto((t) => pulsar(t, tecla));
    setAviso('');
    setRecienGuardado(false);
  }, []);

  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (dialogo.current?.open || e.metaKey || e.ctrlKey) return;
      if (/^\d$/.test(e.key)) teclear(e.key as Tecla);
      else if (e.key === ',' || e.key === '.') teclear(',');
      else if (e.key === 'Backspace') teclear('borrar');
    };
    addEventListener('keydown', alPulsar);
    return () => removeEventListener('keydown', alPulsar);
  }, [teclear]);

  const cambiarTipo = (nuevo: Tipo) => {
    setTipo(nuevo);
    setPago(leerPago(nuevo));
    setAviso('');
  };

  const cambiarPago = (nuevo: string) => {
    setPago(nuevo);
    localStorage.setItem(`pago-${tipo}`, nuevo);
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

  const apuntar = (categoria: string, detalle?: string) =>
    conDatos(async () => {
      await guardar({
        id: crypto.randomUUID(),
        tipo,
        centimos: aCentimos(texto),
        fecha: new Date().toISOString(),
        categoria,
        pago,
        ...(detalle && { detalle }),
      });
      setTexto('');
      setTipo('gasto');
      setPago(leerPago('gasto'));
      setRecienGuardado(true);
      setAviso('✓ Guardado');
    });

  /** Recupera el importe: lo normal es deshacer por haber tocado otra categoría. */
  const deshacer = () =>
    conDatos(async () => {
      if (!ultimo) return;
      await borrar(ultimo.id);
      setTipo(ultimo.tipo);
      setPago(ultimo.pago);
      setTexto(aTexto(ultimo.centimos));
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

  const tocarCategoria = (categoria: string) => {
    if (aCentimos(texto) === 0) return setAviso('Escribe primero el importe');
    if (categoria === OTROS) pedirTexto('detalle');
    else apuntar(categoria);
  };

  const alEnviar = () => {
    const valor = entrada.current!.value.trim();
    dialogo.current!.close();
    if (campo === 'detalle') apuntar(OTROS, valor);
    else if (ultimo) conDatos(() => guardar({ ...ultimo, nota: valor || undefined }));
  };

  return (
    <main className={`app ${tipo}`}>
      <header className="cabecera">
        <div className="tipos" role="group" aria-label="Tipo de apunte">
          {(['gasto', 'ingreso'] as const).map((t) => (
            <button key={t} aria-pressed={tipo === t} onClick={() => cambiarTipo(t)}>
              {t === 'gasto' ? 'Gasto' : 'Ingreso'}
            </button>
          ))}
        </div>
        <output className={`importe${texto.length > 7 ? ' largo' : ''}${texto ? '' : ' vacio'}`}>
          {mostrarTecleado(texto)} €
        </output>
        <p className="aviso" role="status">
          {aviso}
        </p>
        <div className="pagos" role="group" aria-label="Forma de pago">
          {PAGOS[tipo].map((p) => (
            <button key={p} aria-pressed={pago === p} onClick={() => cambiarPago(p)}>
              {p}
            </button>
          ))}
        </div>
      </header>

      {verAyuda && (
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
          <button onClick={() => setVerAyuda(false)}>Entendido</button>
        </aside>
      )}

      <section className="categorias" aria-label="Categorías">
        {CATEGORIAS[tipo].map((c) => (
          <button key={c} onClick={() => tocarCategoria(c)}>
            {c}
          </button>
        ))}
      </section>

      <section className="teclado" aria-label="Teclado">
        {TECLAS.map((t) => (
          <button key={t} onClick={() => teclear(t)} aria-label={t === 'borrar' ? 'Borrar' : undefined}>
            {t === 'borrar' ? '⌫' : t}
          </button>
        ))}
      </section>

      <footer className={`ultimo${recienGuardado ? ' nuevo' : ''}`}>
        {ultimo ? (
          <>
            <div className="ficha" role="status">
              <strong>
                {recienGuardado && '✓ '}
                {ultimo.tipo === 'ingreso' && '+'}
                {formatear(ultimo.centimos)} · {nombre(ultimo)}
              </strong>
              <small>
                {ultimo.nota || `${cuando(ultimo.fecha)} · ${ultimo.pago}`} · {total}{' '}
                {total === 1 ? 'apunte' : 'apuntes'}
              </small>
            </div>
            <button onClick={() => pedirTexto('nota', ultimo.nota)}>Nota</button>
            <button onClick={deshacer}>Deshacer</button>
          </>
        ) : (
          <p>Aquí verás el último apunte guardado.</p>
        )}
      </footer>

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
            <button type="button" onClick={() => dialogo.current!.close()}>
              Cancelar
            </button>
            <button type="submit" className="principal">
              Guardar
            </button>
          </div>
        </form>
      </dialog>
    </main>
  );
}
