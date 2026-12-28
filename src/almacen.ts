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

/** En una sola transacción: o se borran todos o ninguno. */
export async function borrarVarios(ids: string[]) {
  const tx = (await bd()).transaction('apuntes', 'readwrite');
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
}

export async function guardarVarios(apuntes: Apunte[]) {
  const tx = (await bd()).transaction('apuntes', 'readwrite');
  await Promise.all([...apuntes.map((a) => tx.store.put(a)), tx.done]);
}

/** Del más reciente al más antiguo. */
export async function leerTodos(): Promise<Apunte[]> {
  return (await (await bd()).getAllFromIndex('apuntes', 'fecha')).reverse();
}
