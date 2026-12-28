import { useMemo, useState, type CSSProperties, type PointerEvent } from 'react';
import { Boton } from './Boton';
import { acumulado, evolucion, marcas, porCategoria, totales } from './estadisticas';
import { claveMes, diasDelMes, mesCorto, nombreMes, sumarMeses } from './fechas';
import { formatear, redondear } from './importe';
import { Plegable } from './Plegable';
import type { Apunte, Tipo } from './modelo';

interface Props {
  apuntes: Apunte[];
  verCategoria: (mes: string, tipo: Tipo, categoria: string) => void;
}

export function Dashboard({ apuntes, verCategoria }: Props) {
  const actual = claveMes(new Date());
  const [mes, setMes] = useState(actual);
  const [tipo, setTipo] = useState<Tipo>('gasto');

  const enCurso = mes === actual;
  const hoy = new Date().getDate();
  const anterior = sumarMeses(mes, -1);
  // Un mes a medias se compara con los mismos días del anterior, no con el mes entero.
  const hastaDia = enCurso ? hoy : 31;
  const t = useMemo(() => totales(apuntes, mes), [apuntes, mes]);
  const antes = useMemo(() => totales(apuntes, anterior, hastaDia), [apuntes, anterior, hastaDia]);
  const reparto = useMemo(() => porCategoria(apuntes, mes, tipo), [apuntes, mes, tipo]);
  const comparado = enCurso
    ? `1–${Math.min(hoy, diasDelMes(anterior))} ${mesCorto(anterior)}`
    : mesCorto(anterior);

  return (
    <main className="vista">
      <header className="barra">
        <h1>Dashboard</h1>
        <div className="mes">
          <Boton aria-label="Mes anterior" onClick={() => setMes(anterior)}>
            ‹
          </Boton>
          <span role="status">
            <span key={mes} className="aparece">
              {nombreMes(mes)}
            </span>
          </span>
          <Boton
            aria-label="Mes siguiente"
            disabled={mes >= actual}
            onClick={() => setMes(sumarMeses(mes, 1))}
          >
            ›
          </Boton>
        </div>
        <p className="saldo">
          <small>Saldo del mes</small>
          <span key={mes} className="aparece">
            {formatear(t.ingreso - t.gasto)}
          </span>
        </p>
      </header>

      <section className="cifras">
        <Cifra titulo="Gastos" clase="gasto" valor={t.gasto} antes={antes.gasto} comparado={comparado} />
        <Cifra
          titulo="Ingresos"
          clase="ingreso"
          valor={t.ingreso}
          antes={antes.ingreso}
          comparado={comparado}
        />
      </section>

      <section className="tarjeta">
        <div className="titulo">
          <h2>Por categoría</h2>
          <div className="tipos claro" role="group" aria-label="Tipo">
            {(['gasto', 'ingreso'] as const).map((x) => (
              <Boton key={x} aria-pressed={tipo === x} onClick={() => setTipo(x)}>
                {x === 'gasto' ? 'Gastos' : 'Ingresos'}
              </Boton>
            ))}
          </div>
        </div>
        {reparto.length === 0 ? (
          <p className="vacia">
            Sin {tipo === 'gasto' ? 'gastos' : 'ingresos'} en {nombreMes(mes).toLowerCase()}.
          </p>
        ) : (
          <ul key={tipo} className="reparto">
            {reparto.map(({ categoria, centimos }) => (
              <li key={categoria}>
                <Boton onClick={() => verCategoria(mes, tipo, categoria)}>
                  <span>{categoria}</span>
                  <b>{formatear(centimos)}</b>
                  <i>
                    <i
                      className={tipo}
                      style={{ width: `${(centimos / reparto[0].centimos) * 100}%` }}
                    />
                  </i>
                  <small>{Math.round((centimos / t[tipo]) * 100)} %</small>
                </Boton>
              </li>
            ))}
          </ul>
        )}
        {reparto.length > 0 && <p className="pista">Toca una categoría para ver sus apuntes.</p>}
      </section>

      <Ritmo apuntes={apuntes} mes={mes} anterior={anterior} hastaDia={enCurso ? hoy : undefined} />
      <Evolucion apuntes={apuntes} mes={mes} actual={actual} elegir={setMes} />
    </main>
  );
}

function Cifra(p: {
  titulo: string;
  clase: Tipo;
  valor: number;
  antes: number;
  comparado: string;
}) {
  const cambio = p.antes === 0 ? undefined : Math.round(((p.valor - p.antes) / p.antes) * 100);
  return (
    <div className="tarjeta">
      <h2>
        <i className={`marca ${p.clase}`} /> {p.titulo}
      </h2>
      <strong key={p.valor} className="aparece">
        {formatear(p.valor)}
      </strong>
      <small>
        {cambio === undefined
          ? `Sin datos en ${p.comparado}`
          : `${cambio > 0 ? '▲ +' : cambio < 0 ? '▼ −' : '= '}${Math.abs(cambio)} % vs. ${p.comparado}`}
      </small>
    </div>
  );
}

// Medidas de las gráficas, en unidades del viewBox (casi 1:1 con los puntos del iPhone).
const ANCHO = 340;
const ALTO = 170;
const IZQ = 50;
const DER = 8;
const ARRIBA = 10;
const BASE = ALTO - 22;

function Eje({ valores, y }: { valores: number[]; y: (v: number) => number }) {
  return (
    <g className="eje">
      {valores.map((v) => (
        <g key={v}>
          <line x1={IZQ} x2={ANCHO - DER} y1={y(v)} y2={y(v)} />
          <text x={IZQ - 6} y={y(v) + 4} textAnchor="end">
            {redondear(v)}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Índice de la banda que hay bajo el dedo. */
const indiceEn = (e: PointerEvent<SVGSVGElement>, cuantas: number) => {
  const caja = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - caja.left) / caja.width) * ANCHO;
  const i = Math.floor(((x - IZQ) / (ANCHO - IZQ - DER)) * cuantas);
  return Math.max(0, Math.min(cuantas - 1, i));
};

function Ritmo(p: { apuntes: Apunte[]; mes: string; anterior: string; hastaDia?: number }) {
  const [tocado, setTocado] = useState<number>();
  const este = useMemo(() => acumulado(p.apuntes, p.mes, p.hastaDia), [p.apuntes, p.mes, p.hastaDia]);
  const previo = useMemo(() => acumulado(p.apuntes, p.anterior), [p.apuntes, p.anterior]);
  const dias = Math.max(diasDelMes(p.mes), previo.length);
  const maximo = Math.max(este.at(-1)!, previo.at(-1)!);
  if (maximo === 0) return null;

  const eje = marcas(maximo);
  const x = (i: number) => IZQ + ((i + 0.5) / dias) * (ANCHO - IZQ - DER);
  const y = (v: number) => BASE - (v / eje.at(-1)!) * (BASE - ARRIBA);
  const linea = (serie: number[]) => serie.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('');
  const i = Math.min(tocado ?? este.length - 1, dias - 1);
  const mover = (e: PointerEvent<SVGSVGElement>) => setTocado(indiceEn(e, dias));

  return (
    <section className="tarjeta">
      <h2>Gasto acumulado día a día</h2>
      <p className="lectura" role="status">
        <span>Hasta el día {i + 1}</span>
        <span>
          <i className="raya gasto" /> {mesCorto(p.mes)} <b>{i < este.length ? formatear(este[i]) : '—'}</b>
        </span>
        <span>
          <i className="raya previo" /> {mesCorto(p.anterior)}{' '}
          <b>{i < previo.length ? formatear(previo[i]) : '—'}</b>
        </span>
      </p>
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        role="img"
        aria-label={`Gasto acumulado: ${formatear(este.at(-1)!)} en ${nombreMes(p.mes)}, ${formatear(previo.at(-1)!)} en ${nombreMes(p.anterior)}`}
        onPointerDown={mover}
        onPointerMove={mover}
      >
        <Eje valores={eje} y={y} />
        <line className="cursor" x1={x(i)} x2={x(i)} y1={ARRIBA} y2={BASE} />
        <path key={p.anterior} className="linea previo" pathLength="1" d={linea(previo)} />
        <path key={p.mes} className="linea gasto" pathLength="1" d={linea(este)} />
        {i < previo.length && <circle className="punto previo" cx={x(i)} cy={y(previo[i])} r="4" />}
        {i < este.length && <circle className="punto gasto" cx={x(i)} cy={y(este[i])} r="4.5" />}
        <g className="eje">
          {[1, 10, 20, dias].map((d) => (
            <text key={d} x={x(d - 1)} y={ALTO - 5} textAnchor="middle">
              {d}
            </text>
          ))}
        </g>
      </svg>
    </section>
  );
}

function Evolucion(p: {
  apuntes: Apunte[];
  mes: string;
  actual: string;
  elegir: (mes: string) => void;
}) {
  // La ventana no se mueve al elegir un mes que ya se ve.
  const [verTabla, setVerTabla] = useState(false);
  const ultimo = p.mes > sumarMeses(p.actual, -12) ? p.actual : p.mes;
  const meses = useMemo(() => evolucion(p.apuntes, ultimo), [p.apuntes, ultimo]);
  const maximo = Math.max(...meses.map((m) => Math.max(m.gasto, m.ingreso)));
  if (maximo === 0) return null;

  const eje = marcas(maximo);
  const banda = (ANCHO - IZQ - DER) / meses.length;
  const y = (v: number) => BASE - (v / eje.at(-1)!) * (BASE - ARRIBA);
  const grosor = 8;
  const barra = (x: number, v: number) => {
    if (v === 0) return '';
    const r = Math.min(4, BASE - y(v));
    return `M${x} ${BASE}V${y(v) + r}q0 ${-r} ${r} ${-r}h${grosor - 2 * r}q${r} 0 ${r} ${r}V${BASE}z`;
  };
  const elegido = meses.find((m) => m.mes === p.mes)!;

  return (
    <section className="tarjeta">
      <h2>Últimos 12 meses</h2>
      <p className="lectura" role="status">
        <span>{nombreMes(elegido.mes)}</span>
        <span>
          <i className="marca ingreso" /> Ingresos <b>{redondear(elegido.ingreso)}</b>
        </span>
        <span>
          <i className="marca gasto" /> Gastos <b>{redondear(elegido.gasto)}</b>
        </span>
      </p>
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        role="img"
        aria-label="Ingresos y gastos de los últimos 12 meses. Los valores están en la tabla de abajo."
        onClick={(e) => p.elegir(meses[indiceEn(e as unknown as PointerEvent<SVGSVGElement>, 12)].mes)}
      >
        <rect
          className="elegido"
          x={IZQ}
          style={{ transform: `translateX(${meses.indexOf(elegido) * banda}px)` }}
          y={ARRIBA - 6}
          width={banda}
          height={ALTO - ARRIBA + 6}
          rx="6"
        />
        <Eje valores={eje} y={y} />
        {meses.map((m, i) => {
          const centro = IZQ + (i + 0.5) * banda;
          return (
            <g key={m.mes} style={{ '--i': i, '--base': `${BASE}px` } as CSSProperties}>
              <path className="ingreso" d={barra(centro - grosor - 1, m.ingreso)} />
              <path className="gasto" d={barra(centro + 1, m.gasto)} />
              <text x={centro} y={ALTO - 6} textAnchor="middle">
                {mesCorto(m.mes).slice(0, 3)}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="pista">Toca un mes para verlo arriba.</p>
      <Boton className="desplegar" aria-expanded={verTabla} onClick={() => setVerTabla(!verTabla)}>
        Ver en una tabla
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </Boton>
      <Plegable abierto={verTabla}>
        <table>
          <thead>
            <tr>
              <th>Mes</th>
              <th>Ingresos</th>
              <th>Gastos</th>
              <th>Saldo</th>
            </tr>
          </thead>
          <tbody>
            {[...meses].reverse().map((m) => (
              <tr key={m.mes}>
                <td>
                  {mesCorto(m.mes)} {m.mes.slice(0, 4)}
                </td>
                <td>{redondear(m.ingreso)}</td>
                <td>{redondear(m.gasto)}</td>
                <td>{redondear(m.ingreso - m.gasto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Plegable>
    </section>
  );
}
