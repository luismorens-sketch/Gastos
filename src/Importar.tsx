import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Boton } from './Boton';
import { useCategorias } from './categorias';
import { guardarVarios } from './almacen';
import { nombreDia } from './fechas';
import { formatear } from './importe';
import {
  aApunte,
  categoriaIgual,
  convertir,
  detectar,
  repetidos,
  type Mapeo,
  type Movimiento,
  type Signo,
} from './importar';
import type { Hoja } from './hojas';
import { cuantos, OTROS, type Apunte } from './modelo';
import { despedir } from './movimiento';
import { Plegable } from './Plegable';

const POR_PAGINA = 50;

const SIGNOS: Record<Signo, string> = {
  menos: 'Los gastos llevan signo menos',
  mas: 'Los gastos van en positivo',
  columnas: 'Van en dos columnas',
  tipo: 'Lo dice otra columna',
  ingresos: 'Todo son ingresos',
};

interface Props {
  archivo: string;
  hojas: Hoja[];
  apuntes: Apunte[];
  cerrar: () => void;
  refrescar: () => Promise<void>;
  importados: (nuevos: Apunte[]) => void;
}

const grupo = (m: Movimiento) => `${m.tipo} ${m.categoria}`;

const masLarga = (hojas: Hoja[]) =>
  hojas.reduce((mejor, h, i) => (h.filas.length > hojas[mejor].filas.length ? i : mejor), 0);

export function Importar({ archivo, hojas, apuntes, cerrar, refrescar, importados }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const categorias = useCategorias();
  const [indice, setIndice] = useState(() => masLarga(hojas));
  const filas = hojas[indice].filas;
  const [mapeo, setMapeo] = useState<Mapeo>(() => detectar(filas));
  const { movimientos, omitidas } = useMemo(() => convertir(filas, mapeo), [filas, mapeo]);
  const [verColumnas, setVerColumnas] = useState(movimientos.length === 0);
  /** Categoría de la app para cada categoría del archivo que aquí no existe. */
  const [destinos, setDestinos] = useState<Record<string, string>>({});
  /** Lo que se ha marcado o desmarcado a mano. */
  const [cambiados, setCambiados] = useState<ReadonlyMap<number, boolean>>(new Map());
  const [limite, setLimite] = useState(POR_PAGINA);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => dialogo.current!.showModal(), []);

  const yaEstan = useMemo(() => repetidos(movimientos, apuntes), [movimientos, apuntes]);
  const incluido = (i: number) => cambiados.get(i) ?? !yaEstan.has(i);
  const elegidos = movimientos.filter((_, i) => incluido(i));

  const porAsignar = useMemo(() => {
    const grupos = new Map<string, Movimiento[]>();
    for (const m of movimientos) {
      if (categoriaIgual(categorias[m.tipo], m.categoria)) continue;
      grupos.set(grupo(m), [...(grupos.get(grupo(m)) ?? []), m]);
    }
    return [...grupos].sort((a, b) => b[1].length - a[1].length);
  }, [movimientos, categorias]);

  const destino = (m: Movimiento) =>
    categoriaIgual(categorias[m.tipo], m.categoria) ?? destinos[grupo(m)] ?? OTROS;

  const cambiarMapeo = (cambio: Partial<Mapeo>) => {
    setMapeo({ ...mapeo, ...cambio });
    setCambiados(new Map());
    setLimite(POR_PAGINA);
  };

  const cambiarHoja = (i: number) => {
    const nuevo = detectar(hojas[i].filas);
    setIndice(i);
    cambiarMapeo(nuevo);
    setVerColumnas(convertir(hojas[i].filas, nuevo).movimientos.length === 0);
  };

  const titulos = useMemo(() => {
    const ancho = Math.max(...filas.map((f) => f.length));
    const primera = filas[mapeo.cabecera + 1] ?? [];
    return Array.from({ length: ancho }, (_, c) => {
      const titulo = mapeo.cabecera >= 0 && filas[mapeo.cabecera][c];
      const ejemplo = primera[c] === null || primera[c] === undefined ? '' : ` (${primera[c]})`;
      return titulo ? String(titulo) : `Columna ${c + 1}${ejemplo}`;
    });
  }, [filas, mapeo.cabecera]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (ocupado || elegidos.length === 0) return;
    setOcupado(true);
    setError('');
    try {
      const nuevos = elegidos.map((m, i) => aApunte(m, destino(m), i));
      await guardarVarios(nuevos);
      await refrescar();
      await despedir(dialogo.current!);
      importados(nuevos);
    } catch {
      setError('No se ha podido importar. Vuelve a intentarlo.');
      setOcupado(false);
    }
  };

  const columna = (etiqueta: string, dato: keyof Mapeo & string, opcional = false) => (
    <label>
      {etiqueta}
      <select
        value={mapeo[dato]}
        onChange={(e) => cambiarMapeo({ [dato]: Number(e.target.value) })}
      >
        {(opcional || mapeo[dato] === -1) && (
          <option value={-1}>{opcional ? 'No viene' : 'Elige una columna'}</option>
        )}
        {titulos.map((t, c) => (
          <option key={c} value={c}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );

  const reconocidas = [
    ['Fecha', mapeo.fecha],
    [mapeo.signo === 'columnas' ? 'Gastos' : 'Importe', mapeo.importe],
    ['Ingresos', mapeo.signo === 'columnas' ? mapeo.ingresos : -1],
    ['Concepto', mapeo.concepto],
    ['Categoría', mapeo.categoria],
  ] as const;

  return (
    <dialog
      ref={dialogo}
      className="editar importar"
      onClose={cerrar}
      aria-labelledby="titulo-importar"
    >
      <form onSubmit={enviar}>
        <h2 id="titulo-importar">Importar</h2>
        <p className="archivo-elegido">{archivo}</p>

        {hojas.length > 1 && (
          <label>
            Hoja
            <select value={indice} onChange={(e) => cambiarHoja(Number(e.target.value))}>
              {hojas.map((h, i) => (
                <option key={i} value={i}>
                  {h.nombre}
                </option>
              ))}
            </select>
          </label>
        )}

        <p>
          {movimientos.length === 0
            ? 'No reconozco las columnas de este archivo. Dime cuáles son la fecha y el importe.'
            : reconocidas
                .filter(([, c]) => c >= 0)
                .map(([dato, c]) => `${dato}: «${titulos[c]}»`)
                .join(' · ')}
        </p>
        <Boton
          type="button"
          className="desplegar"
          aria-expanded={verColumnas}
          onClick={() => setVerColumnas(!verColumnas)}
        >
          Cambiar las columnas
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </Boton>
        <Plegable abierto={verColumnas}>
          <div className="columnas">
            {columna('Fecha', 'fecha')}
            <label>
              Gastos e ingresos
              <select
                value={mapeo.signo}
                onChange={(e) => cambiarMapeo({ signo: e.target.value as Signo })}
              >
                {Object.entries(SIGNOS).map(([valor, texto]) => (
                  <option key={valor} value={valor}>
                    {texto}
                  </option>
                ))}
              </select>
            </label>
            {columna(mapeo.signo === 'columnas' ? 'Gastos' : 'Importe', 'importe')}
            {mapeo.signo === 'columnas' && columna('Ingresos', 'ingresos')}
            {mapeo.signo === 'tipo' && columna('Gasto o ingreso', 'tipo')}
            {columna('Concepto', 'concepto', true)}
            {columna('Categoría', 'categoria', true)}
          </div>
        </Plegable>

        {porAsignar.length > 0 && (
          <section className="destinos">
            <h3>¿En qué categoría los pongo?</h3>
            {porAsignar.map(([clave, suyos]) => {
              const { tipo, categoria } = suyos[0];
              const tipos = tipo === 'gasto' ? 'Gastos' : 'Ingresos';
              return (
                <label key={clave}>
                  {categoria ? `${tipos}: «${categoria}»` : `${tipos} sin categoría`} (
                  {suyos.length})
                  <select
                    value={destinos[clave] ?? OTROS}
                    onChange={(e) => setDestinos({ ...destinos, [clave]: e.target.value })}
                  >
                    {categorias[tipo].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              );
            })}
          </section>
        )}

        {movimientos.length > 0 && (
          <section>
            <h3>
              {elegidos.length} de {cuantos(movimientos.length)}
            </h3>
            {yaEstan.size > 0 && (
              <p>
                {yaEstan.size === 1
                  ? 'Hay 1 que parece repetido: ya tienes uno con la misma fecha e importe. Está sin marcar.'
                  : `Hay ${yaEstan.size} que parecen repetidos: ya tienes otros con la misma fecha e importe. Están sin marcar.`}
              </p>
            )}
            {omitidas > 0 && (
              <p>
                {omitidas === 1
                  ? '1 fila no tiene fecha o importe y se queda fuera.'
                  : `${omitidas} filas no tienen fecha o importe y se quedan fuera.`}
              </p>
            )}
            <ul className="lista eligiendo">
              {movimientos.slice(0, limite).map((m, i) => (
                <li key={i}>
                  <Boton
                    type="button"
                    className="fila"
                    aria-pressed={incluido(i)}
                    onClick={() => setCambiados(new Map(cambiados).set(i, !incluido(i)))}
                  >
                    <svg className="casilla" viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="11" />
                      <path pathLength="1" d="M7 12.5l3.5 3.5L17 9" />
                    </svg>
                    <span>
                      <strong>{m.nota || destino(m)}</strong>
                      <small>
                        {[yaEstan.has(i) && '¿Repetido?', nombreDia(m.dia), m.nota && destino(m)]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </span>
                    <b className={m.tipo}>
                      {m.tipo === 'ingreso' ? '+' : '−'}
                      {formatear(m.centimos)}
                    </b>
                  </Boton>
                </li>
              ))}
            </ul>
            {movimientos.length > limite && (
              <Boton type="button" className="mas" onClick={() => setLimite(limite + POR_PAGINA)}>
                Ver más ({movimientos.length - limite})
              </Boton>
            )}
          </section>
        )}

        <div className="pie">
          {error && <p role="alert">{error}</p>}
          <Boton type="button" onClick={() => despedir(dialogo.current!)}>
            Cancelar
          </Boton>
          <Boton type="submit" className="principal" disabled={ocupado || elegidos.length === 0}>
            Importar {elegidos.length || ''}
          </Boton>
        </div>
      </form>
    </dialog>
  );
}
