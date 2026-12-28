import { claveDia, claveMes, sumarMeses } from './fechas';
import { formatear } from './importe';
import { nombre, type Apunte, type Tipo } from './modelo';

export type Orden = 'recientes' | 'antiguos' | 'mayor' | 'menor';

export interface Filtros {
  texto: string;
  tipo: 'todos' | Tipo;
  /** 'todo', 'este-mes', 'mes-pasado', 'este-ano', 'fechas' o un mes concreto ("2026-12"). */
  periodo: string;
  desde: string;
  hasta: string;
  categoria: string;
  pago: string;
  orden: Orden;
}

export const SIN_FILTROS: Filtros = {
  texto: '',
  tipo: 'todos',
  periodo: 'todo',
  desde: '',
  hasta: '',
  categoria: '',
  pago: '',
  orden: 'recientes',
};

/** Para que "nomina" encuentre "Nómina". */
const llano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function enPeriodo(iso: string, f: Filtros, hoy: Date): boolean {
  if (f.periodo === 'todo') return true;
  const fecha = new Date(iso);
  if (f.periodo === 'fechas') {
    const dia = claveDia(fecha);
    return (!f.desde || dia >= f.desde) && (!f.hasta || dia <= f.hasta);
  }
  if (f.periodo === 'este-ano') return fecha.getFullYear() === hoy.getFullYear();
  const mes =
    f.periodo === 'este-mes'
      ? claveMes(hoy)
      : f.periodo === 'mes-pasado'
        ? sumarMeses(claveMes(hoy), -1)
        : f.periodo;
  return claveMes(fecha) === mes;
}

export function filtrar(apuntes: Apunte[], f: Filtros, hoy = new Date()): Apunte[] {
  const palabras = llano(f.texto).split(/\s+/).filter(Boolean);
  const encontrados = apuntes.filter((a) => {
    if (f.tipo !== 'todos' && a.tipo !== f.tipo) return false;
    if (f.categoria && a.categoria !== f.categoria) return false;
    if (f.pago && a.pago !== f.pago) return false;
    if (!enPeriodo(a.fecha, f, hoy)) return false;
    if (palabras.length === 0) return true;
    const donde = llano(`${nombre(a)} ${a.nota ?? ''} ${a.pago} ${a.tipo} ${formatear(a.centimos)}`);
    return palabras.every((p) => donde.includes(p));
  });

  const porFecha = (a: Apunte, b: Apunte) => b.fecha.localeCompare(a.fecha);
  const orden: Record<Orden, (a: Apunte, b: Apunte) => number> = {
    recientes: porFecha,
    antiguos: (a, b) => porFecha(b, a),
    mayor: (a, b) => b.centimos - a.centimos || porFecha(a, b),
    menor: (a, b) => a.centimos - b.centimos || porFecha(a, b),
  };
  return encontrados.sort(orden[f.orden]);
}
