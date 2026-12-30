import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Boton } from './Boton';
import {
  conColor,
  elegido,
  guardarColores,
  hayElegidos,
  MUESTRAS,
  seParecen,
  tonos,
  useColores,
  type Modo,
} from './colores';
import type { Tipo } from './modelo';
import { despedir } from './movimiento';

const enOscuro = () => matchMedia('(prefers-color-scheme: dark)').matches;

export function MisColores({ cerrar }: { cerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const colores = useColores();
  const [tipo, setTipo] = useState<Tipo>('gasto');
  const [modo, setModo] = useState<Modo>(() => (enOscuro() ? 'oscuro' : 'claro'));

  useEffect(() => dialogo.current!.showModal(), []);

  const actual = elegido(colores, tipo, modo);
  const propio = !MUESTRAS.some(([, c]) => c === actual);
  const elegir = (color: string) => guardarColores(conColor(colores, tipo, modo, color));

  const suyos = tonos(colores, tipo, modo);
  const barras = (['ingreso', 'gasto'] as const).map((t) => tonos(colores, t, modo).grafica);

  return (
    <dialog
      ref={dialogo}
      className="editar mis-colores"
      onClose={cerrar}
      aria-labelledby="titulo-colores"
    >
      <div className="contenido">
        <h2 id="titulo-colores">Colores</h2>
        <div className="tipos claro" role="group" aria-label="Qué color cambiar">
          {(['gasto', 'ingreso'] as const).map((t) => (
            <Boton key={t} aria-pressed={tipo === t} onClick={() => setTipo(t)}>
              {t === 'gasto' ? 'Gastos' : 'Ingresos'}
            </Boton>
          ))}
        </div>
        <div className="tipos claro" role="group" aria-label="En qué modo">
          {(['claro', 'oscuro'] as const).map((m) => (
            <Boton key={m} aria-pressed={modo === m} onClick={() => setModo(m)}>
              {m === 'claro' ? 'Modo claro' : 'Modo oscuro'}
            </Boton>
          ))}
        </div>

        <div
          className={`previa ${modo}`}
          aria-hidden="true"
          style={{ '--base': suyos.base, '--suave-c': suyos.tinte, '--texto-c': suyos.texto } as CSSProperties}
        >
          <p>28,50 €</p>
          <div>
            <span>{tipo === 'gasto' ? 'Ocio' : 'Nómina'}</span>
            <span>Otros</span>
            <span>{tipo === 'gasto' ? 'Deshacer' : '+28,50 €'}</span>
            <svg viewBox="0 0 74 34">
              {[20, 13, 27, 17, 24, 30].map((alto, i) => (
                <path
                  key={i}
                  style={{ fill: barras[i % 2] }}
                  d={`M${i * 11 + Math.floor(i / 2) * 5} 34v-${alto - 2}q0-2 2-2h5q2 0 2 2v${alto - 2}z`}
                />
              ))}
            </svg>
          </div>
        </div>

        <div className="paleta" role="group" aria-label="Color">
          {MUESTRAS.map(([nombre, color]) => (
            <Boton
              key={color}
              aria-label={nombre}
              aria-pressed={color === actual}
              style={{ '--muestra': color } as CSSProperties}
              onClick={() => elegir(color)}
            />
          ))}
          <label className={propio ? 'libre activo' : 'libre'} style={{ '--muestra': actual } as CSSProperties}>
            <input
              type="color"
              aria-label="Otro color"
              value={actual}
              onChange={(e) => elegir(e.target.value.toLowerCase())}
            />
          </label>
        </div>

        <p role="status">
          {seParecen(colores, modo)
            ? 'Gastos e ingresos se parecen mucho: te costará distinguirlos, sobre todo en las gráficas.'
            : modo === 'oscuro' && !colores[tipo].oscuro
              ? 'Sigue al del modo claro, adaptado. Toca otro si aquí lo quieres distinto.'
              : 'El último círculo abre todos los colores. Si es muy claro, se oscurece para que se lea.'}
        </p>
        <Boton className="secundario" disabled={!hayElegidos(colores)} onClick={() => guardarColores()}>
          Volver a los originales
        </Boton>
        <Boton onClick={() => despedir(dialogo.current!)}>Cerrar</Boton>
      </div>
    </dialog>
  );
}
