import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Boton } from './Boton';
import { recuperarCategorias, useCategorias } from './categorias';
import { recuperarColores, useColores } from './colores';
import { recuperarIconos, useIconos } from './iconos';
import { guardarVarios } from './almacen';
import { anotarCopia, ultimaCopia } from './avisoCopia';
import { crearCopia, esJson, faltan, leerCopia, type Copia } from './copia';
import { entregar } from './entregar';
import { crearExcel } from './excel';
import { claveDia, nombreDia } from './fechas';
import { leerHojas, type Hoja } from './hojas';
import { despedir } from './movimiento';
import { cuantos, type Apunte } from './modelo';

const ACEPTA = [
  '.json,.xlsx,.xls,.xlsm,.ods,.csv,.tsv,.txt',
  'application/json,text/csv,application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
].join();

interface Props {
  /** Los que van al Excel: todos, los filtrados o los seleccionados. */
  paraExcel: Apunte[];
  todos: Apunte[];
  /** Al exportar una selección no se ofrece la copia, que siempre lleva todo. */
  conCopia: boolean;
  cerrar: () => void;
  importar: (archivo: string, hojas: Hoja[]) => void;
  verCategorias: () => void;
  verColores: () => void;
  refrescar: () => Promise<void>;
}

export function Ajustes({
  paraExcel,
  todos,
  conCopia,
  cerrar,
  importar,
  verCategorias,
  verColores,
  refrescar,
}: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const categorias = useCategorias();
  const iconos = useIconos();
  const colores = useColores();
  const [excel, setExcel] = useState<File>();
  const [ultima, setUltima] = useState(ultimaCopia);
  const [recuperables, setRecuperables] = useState<Copia>();
  const [aviso, setAviso] = useState('');
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState('');
  const copia = useMemo(
    () => crearCopia(todos, categorias, iconos, colores),
    [todos, categorias, iconos, colores],
  );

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

  const abrirCopia = (texto: string) => {
    const leida = leerCopia(texto);
    const { creada, apuntes } = leida;
    const nuevos = faltan(apuntes, todos);
    const dia = nombreDia(claveDia(new Date(creada))).toLowerCase();
    setRecuperables(nuevos.length ? { ...leida, apuntes: nuevos } : undefined);
    setAviso(
      `Es una copia de ${dia}, con ${cuantos(apuntes.length)}. ` +
        (nuevos.length ? `Aquí ${nuevos.length === 1 ? 'falta' : 'faltan'} ${nuevos.length}.` : 'Ya los tienes todos.'),
    );
  };

  /** Una copia se recupera aquí mismo; lo demás pasa a la pantalla de revisar. */
  const abrir = async (e: ChangeEvent<HTMLInputElement>) => {
    const entrada = e.target;
    const archivo = entrada.files?.[0];
    if (!archivo) return;
    setError('');
    setAviso('');
    setRecuperables(undefined);
    setLeyendo(true);
    let copia = false;
    try {
      // Se mira el contenido y no el nombre, que puede haber cambiado al guardarlo.
      copia = esJson(await archivo.slice(0, 100).text());
      if (copia) abrirCopia(await archivo.text());
      else {
        const hojas = await leerHojas(await archivo.arrayBuffer());
        if (hojas.length === 0) setError('Ese archivo está vacío.');
        else {
          await despedir(dialogo.current!);
          importar(archivo.name, hojas);
        }
      }
    } catch {
      setError(
        copia
          ? 'Ese archivo no es una copia de seguridad de esta app, o está dañado.'
          : 'No se ha podido leer ese archivo. Comprueba que es una copia, un Excel o un CSV, y que no tiene contraseña.',
      );
    }
    setLeyendo(false);
    // Para poder elegir otra vez el mismo archivo.
    entrada.value = '';
  };

  const recuperar = async () => {
    if (!recuperables) return;
    setError('');
    try {
      await guardarVarios(recuperables.apuntes);
      recuperarCategorias(recuperables.categorias);
      recuperarIconos(recuperables.iconos);
      recuperarColores(recuperables.colores);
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
      {conCopia && (
        <section>
          <h2>Personalizar</h2>
          <div className="pareja">
            {(
              [
                ['Categorías', verCategorias],
                ['Colores', verColores],
              ] as const
            ).map(([nombre, ver]) => (
              <Boton
                key={nombre}
                className="secundario"
                onClick={async () => {
                  if (await despedir(dialogo.current!)) ver();
                }}
              >
                {nombre}
              </Boton>
            ))}
          </div>
        </section>
      )}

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
        </section>
      )}

      {conCopia && (
        <section>
          <h2>Importar datos</h2>
          <p>
            Elige una copia de seguridad, un Excel o un CSV. Antes de añadir nada verás qué contiene.
          </p>
          <label className="archivo">
            {leyendo ? 'Leyendo…' : 'Importar datos'}
            <input type="file" disabled={leyendo} accept={ACEPTA} onChange={abrir} />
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
