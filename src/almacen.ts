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

/** Del más reciente al más antiguo. */
export async function leerTodos(): Promise<Apunte[]> {
  return (await (await bd()).getAllFromIndex('apuntes', 'fecha')).reverse();
}
