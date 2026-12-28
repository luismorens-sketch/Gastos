import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Boton } from './Boton';
import { guardarVarios } from './almacen';
import { anotarCopia, ultimaCopia } from './avisoCopia';
import { crearCopia, faltan, leerCopia } from './copia';
import { entregar } from './entregar';
import { crearExcel } from './excel';
import { claveDia, nombreDia } from './fechas';
import { leerHojas, type Hoja } from './hojas';
import { despedir } from './movimiento';
import { cuantos, type Apunte } from './modelo';

interface Props {
  /** Los que van al Excel: todos, los filtrados o los seleccionados. */
  paraExcel: Apunte[];
  todos: Apunte[];
  /** Al exportar una selección no se ofrece la copia, que siempre lleva todo. */
  conCopia: boolean;
  cerrar: () => void;
  importar: (archivo: string, hojas: Hoja[]) => void;
  refrescar: () => Promise<void>;
}

export function Exportar({ paraExcel, todos, conCopia, cerrar, importar, refrescar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [excel, setExcel] = useState<File>();
  const [ultima, setUltima] = useState(ultimaCopia);
  const [recuperables, setRecuperables] = useState<{ creada: string; apuntes: Apunte[] }>();
  const [aviso, setAviso] = useState('');
  const [leyendo, setLeyendo] = useState(false);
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
    anotarCopia();
    setUltima(ultimaCopia());
  };

  const abrirExcel = async (e: ChangeEvent<HTMLInputElement>) => {
    const entrada = e.target;
    const archivo = entrada.files?.[0];
    if (!archivo) return;
    setError('');
    setLeyendo(true);
    try {
      const hojas = await leerHojas(await archivo.arrayBuffer());
      if (hojas.length === 0) setError('Ese archivo está vacío.');
      else {
        await despedir(dialogo.current!);
        importar(archivo.name, hojas);
      }
    } catch {
      setError(
        'No se ha podido leer ese archivo. Comprueba que es un Excel o un CSV y que no tiene contraseña.',
      );
    }
    setLeyendo(false);
    entrada.value = '';
  };

  const abrirCopia = async (e: ChangeEvent<HTMLInputElement>) => {
    const entrada = e.target;
    const archivo = entrada.files?.[0];
    if (!archivo) return;
    setError('');
    setAviso('');
    setRecuperables(undefined);
    try {
      const { creada, apuntes } = leerCopia(await archivo.text());
      const nuevos = faltan(apuntes, todos);
      const dia = nombreDia(claveDia(new Date(creada))).toLowerCase();
      setRecuperables(nuevos.length ? { creada, apuntes: nuevos } : undefined);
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
    if (!recuperables) return;
    setError('');
    try {
      await guardarVarios(recuperables.apuntes);
      // Lo recuperado ya está a salvo en esa copia.
      anotarCopia(recuperables.creada);
      setUltima(ultimaCopia());
      await refrescar();
      setAviso(`${cuantos(recuperables.apuntes.length)} de vuelta.`);
      setRecuperables(undefined);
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
        <Boton
          className="principal"
          disabled={!excel || paraExcel.length === 0}
          onClick={() => compartir(excel!)}
        >
          Exportar a Excel
        </Boton>
        {conCopia && (
          <label className="archivo">
            {leyendo ? 'Leyendo…' : 'Importar un Excel o CSV'}
            <input
              type="file"
              disabled={leyendo}
              accept=".xlsx,.xls,.xlsm,.ods,.csv,.tsv,.txt,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={abrirExcel}
            />
          </label>
        )}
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
          <Boton
            className="principal"
            disabled={todos.length === 0}
            onClick={() => compartir(copia, copiaHecha)}
          >
            Guardar copia
          </Boton>
          <label className="archivo">
            Recuperar una copia
            <input type="file" accept=".json,application/json" onChange={abrirCopia} />
          </label>
          {aviso && <p key={aviso} role="status" className="aparece">{aviso}</p>}
          {recuperables && (
            <Boton className="principal aparece" onClick={recuperar}>
              Recuperar {recuperables.apuntes.length}
            </Boton>
          )}
        </section>
      )}

      {error && <p role="alert">{error}</p>}
      <Boton onClick={() => despedir(dialogo.current!)}>Cerrar</Boton>
    </dialog>
  );
}
