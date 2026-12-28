import { useEffect, useRef, useState, type FormEvent } from 'react';
import { borrar, guardar } from './almacen';
import { claveDia } from './fechas';
import { aCentimos, aTexto } from './importe';
import { CATEGORIAS, OTROS, PAGOS, type Apunte, type Tipo } from './modelo';

const paraCampo = (iso: string) => {
  const d = new Date(iso);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${claveDia(d)}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
};

/** Acepta "1.234,5", "28,50" y también "28.50". */
export function leerImporte(texto: string): number | undefined {
  let t = texto.replace(/[\s€]/g, '');
  if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  else t = t.replace('.', ',');
  if (!/^\d{1,7}(,\d{0,2})?$/.test(t)) return undefined;
  return aCentimos(t) || undefined;
}

interface Props {
  apunte: Apunte;
  cerrar: () => void;
  refrescar: () => Promise<void>;
}

export function Editar({ apunte, cerrar, refrescar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [tipo, setTipo] = useState<Tipo>(apunte.tipo);
  const [importe, setImporte] = useState(aTexto(apunte.centimos));
  const [categoria, setCategoria] = useState(apunte.categoria);
  const [detalle, setDetalle] = useState(apunte.detalle ?? '');
  const [pago, setPago] = useState(apunte.pago);
  const [fecha, setFecha] = useState(paraCampo(apunte.fecha));
  const [nota, setNota] = useState(apunte.nota ?? '');
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => dialogo.current!.showModal(), []);

  const conservar = (lista: string[], actual: string) =>
    lista.includes(actual) ? lista : [...lista, actual];

  const cambiarTipo = (t: Tipo) => {
    setTipo(t);
    if (!CATEGORIAS[t].includes(categoria)) setCategoria(CATEGORIAS[t][0]);
    if (!PAGOS[t].includes(pago)) setPago(PAGOS[t][0]);
  };

  const hacer = async (accion: () => Promise<void>) => {
    try {
      await accion();
      await refrescar();
      cerrar();
    } catch {
      setError('No se ha podido guardar. Vuelve a intentarlo.');
    }
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const centimos = leerImporte(importe);
    if (!centimos) return setError('Escribe un importe válido, por ejemplo 28,50.');
    if (!fecha) return setError('Elige una fecha.');
    // Si no se toca la fecha, se conservan también los segundos.
    const cuando =
      fecha === paraCampo(apunte.fecha) ? apunte.fecha : new Date(fecha).toISOString();
    const nuevo: Apunte = { id: apunte.id, tipo, centimos, fecha: cuando, categoria, pago };
    if (categoria === OTROS && detalle.trim()) nuevo.detalle = detalle.trim();
    if (nota.trim()) nuevo.nota = nota.trim();
    hacer(() => guardar(nuevo));
  };

  return (
    <dialog ref={dialogo} className={`editar ${tipo}`} onClose={cerrar} aria-label="Editar apunte">
      <form onSubmit={enviar}>
        <div className="tipos claro" role="group" aria-label="Tipo de apunte">
          {(['gasto', 'ingreso'] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tipo === t} onClick={() => cambiarTipo(t)}>
              {t === 'gasto' ? 'Gasto' : 'Ingreso'}
            </button>
          ))}
        </div>
        <label>
          Importe (€)
          <input inputMode="decimal" value={importe} onChange={(e) => setImporte(e.target.value)} />
        </label>
        <label>
          Categoría
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {conservar(CATEGORIAS[tipo], categoria).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {categoria === OTROS && (
          <label>
            De qué se trata
            <input maxLength={80} value={detalle} onChange={(e) => setDetalle(e.target.value)} />
          </label>
        )}
        <label>
          Forma de pago
          <select value={pago} onChange={(e) => setPago(e.target.value)}>
            {conservar(PAGOS[tipo], pago).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          Fecha y hora
          <input type="datetime-local" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label>
          Nota
          <input maxLength={80} value={nota} onChange={(e) => setNota(e.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div>
          <button type="button" onClick={() => dialogo.current!.close()}>
            Cancelar
          </button>
          <button type="submit" className="principal">
            Guardar
          </button>
        </div>
        <button
          type="button"
          className={confirmar ? 'borrar seguro' : 'borrar'}
          onClick={() => (confirmar ? hacer(() => borrar(apunte.id)) : setConfirmar(true))}
        >
          {confirmar ? 'Toca otra vez para borrarlo' : 'Borrar apunte'}
        </button>
      </form>
    </dialog>
  );
}
