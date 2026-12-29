import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Boton } from './Boton';
import { useCategorias } from './categorias';
import { iconoDe, useIconos } from './iconos';
import { borrar, guardar } from './almacen';
import { claveDia, enDia } from './fechas';
import { aCentimos, aTexto } from './importe';
import { despedir } from './movimiento';
import { Plegable } from './Plegable';
import { OTROS, type Apunte, type Tipo } from './modelo';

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
  const categorias = useCategorias();
  const iconos = useIconos();
  const [tipo, setTipo] = useState<Tipo>(apunte.tipo);
  const [importe, setImporte] = useState(aTexto(apunte.centimos));
  const [categoria, setCategoria] = useState(apunte.categoria);
  const [detalle, setDetalle] = useState(apunte.detalle ?? '');
  const [fecha, setFecha] = useState(claveDia(new Date(apunte.fecha)));
  const [nota, setNota] = useState(apunte.nota ?? '');
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => dialogo.current!.showModal(), []);

  const conservar = (lista: string[], actual: string) =>
    lista.includes(actual) ? lista : [...lista, actual];

  const cambiarTipo = (t: Tipo) => {
    setTipo(t);
    if (!categorias[t].includes(categoria)) setCategoria(categorias[t][0]);
  };

  const hacer = async (accion: () => Promise<void>) => {
    try {
      await accion();
      await refrescar();
      despedir(dialogo.current!);
    } catch {
      setError('No se ha podido guardar. Vuelve a intentarlo.');
    }
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const centimos = leerImporte(importe);
    if (!centimos) return setError('Escribe un importe válido, por ejemplo 28,50.');
    if (!fecha) return setError('Elige una fecha.');
    const nuevo: Apunte = {
      ...apunte,
      tipo,
      centimos,
      categoria,
      fecha: enDia(fecha, new Date(apunte.fecha)),
      creado: apunte.creado ?? apunte.fecha,
      detalle: (categoria === OTROS && detalle.trim()) || undefined,
      nota: nota.trim() || undefined,
    };
    hacer(() => guardar(nuevo));
  };

  return (
    <dialog ref={dialogo} className={`editar ${tipo}`} onClose={cerrar} aria-label="Editar apunte">
      <form onSubmit={enviar}>
        <div className="tipos claro" role="group" aria-label="Tipo de apunte">
          {(['gasto', 'ingreso'] as const).map((t) => (
            <Boton key={t} type="button" aria-pressed={tipo === t} onClick={() => cambiarTipo(t)}>
              {t === 'gasto' ? 'Gasto' : 'Ingreso'}
            </Boton>
          ))}
        </div>
        <label>
          Importe (€)
          <input inputMode="decimal" value={importe} onChange={(e) => setImporte(e.target.value)} />
        </label>
        <label>
          Categoría
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {conservar(categorias[tipo], categoria).map((c) => (
              <option key={c} value={c}>
                {iconoDe(iconos, tipo, c)} {c}
              </option>
            ))}
          </select>
        </label>
        <Plegable abierto={categoria === OTROS}>
          <label>
            De qué se trata
            <input maxLength={80} value={detalle} onChange={(e) => setDetalle(e.target.value)} />
          </label>
        </Plegable>
        <label>
          Fecha
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label>
          Nota
          <input maxLength={80} value={nota} onChange={(e) => setNota(e.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div>
          <Boton type="button" onClick={() => despedir(dialogo.current!)}>
            Cancelar
          </Boton>
          <Boton type="submit" className="principal">
            Guardar
          </Boton>
        </div>
        <Boton
          type="button"
          className={confirmar ? 'borrar seguro' : 'borrar'}
          onClick={() => (confirmar ? hacer(() => borrar(apunte.id)) : setConfirmar(true))}
        >
          {confirmar ? 'Toca otra vez para borrarlo' : 'Borrar apunte'}
        </Boton>
      </form>
    </dialog>
  );
}
