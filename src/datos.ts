import { openDB, type DBSchema } from 'idb';
import type { Apunte } from './modelo';

interface Esquema extends DBSchema {
  apuntes: { key: string; value: Apunte; indexes: { fecha: string } };
}

const abrir = () =>
  openDB<Esquema>('gastos', 1, {
    upgrade(db) {
      db.createObjectStore('apuntes', { keyPath: 'id' }).createIndex('fecha', 'fecha');
    },
  });

let conexion: ReturnType<typeof abrir> | undefined;
const bd = () => (conexion ??= abrir());

export async function guardar(apunte: Apunte) {
  await (await bd()).put('apuntes', apunte);
}

export async function borrar(id: string) {
  await (await bd()).delete('apuntes', id);
}

export async function resumen(): Promise<{ ultimo?: Apunte; total: number }> {
  const tx = (await bd()).transaction('apuntes');
  const [cursor, total] = await Promise.all([
    tx.store.index('fecha').openCursor(null, 'prev'),
    tx.store.count(),
  ]);
  return { ultimo: cursor?.value, total };
}
