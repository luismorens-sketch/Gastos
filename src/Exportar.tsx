import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { guardarVarios } from './almacen';
import { crearCopia, faltan, leerCopia } from './copia';
import { entregar } from './entregar';
import { crearExcel } from './excel';
import { claveDia, nombreDia } from './fechas';
import { despedir } from './movimiento';
import { cuantos, type Apunte } from './modelo';

const ULTIMA_COPIA = 'ultima-copia';

interface Props {
  /** Los que van al Excel: todos, los filtrados o los seleccionados. */
  paraExcel: Apunte[];
  todos: Apunte[];
  /** Al exportar una selección no se ofrece la copia, que siempre lleva todo. */
  conCopia: boolean;
  cerrar: () => void;
  refrescar: () => Promise<void>;
}

export function Exportar({ paraExcel, todos, conCopia, cerrar, refrescar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [excel, setExcel] = useState<File>();
  const [ultima, setUltima] = useState(() => localStorage.getItem(ULTIMA_COPIA));
  const [recuperables, setRecuperables] = useState<Apunte[]>([]);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const copia = useMemo(() => crearCopia(todos), [todos]);

  useEffect(() => dialogo.current!.showModal(), []);

  useEffect(() => {
    let vigente = true;
    setExcel(undefined);
    crearExcel(paraExcel).then(
      (f) => vigente && setExcel(f),
      () => vigente && setError('No se ha podido preparar el Excel. Cierra y vuelve a intentarlo.'),
    );
    return () => {
      vigente = false;
    };
  }, [paraExcel]);

  const compartir = async (archivo: File, despues?: () => void) => {
    setError('');
    try {
      if (await entregar(archivo)) despues?.();
    } catch {
      setError('No se ha podido compartir el archivo. Vuelve a intentarlo.');
    }
  };

  const copiaHecha = () => {
    const ahora = new Date().toISOString();
    localStorage.setItem(ULTIMA_COPIA, ahora);
    setUltima(ahora);
  };

  const abrirCopia = async (e: ChangeEvent<HTMLInputElement>) => {
    const entrada = e.target;
    const archivo = entrada.files?.[0];
    if (!archivo) return;
    setError('');
    setAviso('');
    setRecuperables([]);
    try {
      const { creada, apuntes } = leerCopia(await archivo.text());
      const nuevos = faltan(apuntes, todos);
      const dia = nombreDia(claveDia(new Date(creada))).toLowerCase();
      setRecuperables(nuevos);
      setAviso(
        `Copia de ${dia}, con ${cuantos(apuntes.length)}. ` +
          (nuevos.length ? `Aquí faltan ${nuevos.length}.` : 'Ya los tienes todos.'),
      );
    } catch {
      setError('Ese archivo no es una copia de seguridad de esta app.');
    }
    // Para poder elegir otra vez el mismo archivo.
    entrada.value = '';
  };

  const recuperar = async () => {
    setError('');
    try {
      await guardarVarios(recuperables);
      await refrescar();
      setAviso(`${cuantos(recuperables.length)} de vuelta.`);
      setRecuperables([]);
    } catch {
      setError('No se ha podido recuperar la copia. Vuelve a intentarlo.');
    }
  };

  return (
    <dialog
      ref={dialogo}
      className="editar exportar"
      onClose={cerrar}
      aria-labelledby="titulo-exportar"
    >
      <section>
        <h2 id="titulo-exportar">Excel</h2>
        <p>
          {!conCopia
            ? `${cuantos(paraExcel.length)}, los que has seleccionado.`
            : paraExcel.length < todos.length
              ? `${cuantos(paraExcel.length)} de ${todos.length}, los que ves con los filtros.`
              : `Todo: ${cuantos(todos.length)}.`}
        </p>
        <button
          className="principal"
          disabled={!excel || paraExcel.length === 0}
          onClick={() => compartir(excel!)}
        >
          Exportar a Excel
        </button>
      </section>

      {conCopia && (
        <section>
          <h2>Copia de seguridad</h2>
          <p>
            {ultima
              ? `Última copia: ${nombreDia(claveDia(new Date(ultima))).toLowerCase()}.`
              : 'Aún no has hecho ninguna.'}{' '}
            Lleva siempre todos los apuntes. Guárdala en Archivos, en iCloud Drive.
          </p>
          <button
            className="principal"
            disabled={todos.length === 0}
            onClick={() => compartir(copia, copiaHecha)}
          >
            Guardar copia
          </button>
          <label className="archivo">
            Recuperar una copia
            <input type="file" accept=".json,application/json" onChange={abrirCopia} />
          </label>
          {aviso && <p key={aviso} role="status" className="aparece">{aviso}</p>}
          {recuperables.length > 0 && (
            <button className="principal aparece" onClick={recuperar}>
              Recuperar {recuperables.length}
            </button>
          )}
        </section>
      )}

      {error && <p role="alert">{error}</p>}
      <button onClick={() => despedir(dialogo.current!)}>Cerrar</button>
    </dialog>
  );
}
