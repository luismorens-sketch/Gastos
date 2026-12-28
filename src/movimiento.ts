import { useLayoutEffect, useRef, type RefObject } from 'react';

/* Las transiciones están en estilos.css; aquí, las que el CSS no puede hacer solo. */

const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const SUAVE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/** Lo mismo que dura la salida en estilos.css. */
const SALIDA = 150;

/** Cierra un diálogo con su salida. Devuelve false si ya se estaba cerrando. */
export async function despedir(dialogo: HTMLDialogElement): Promise<boolean> {
  if (!dialogo.open || 'saliendo' in dialogo.dataset) return false;
  if (!quieto.matches) {
    dialogo.dataset.saliendo = '';
    await new Promise((r) => setTimeout(r, SALIDA));
    delete dialogo.dataset.saliendo;
  }
  dialogo.close();
  return true;
}

/** Señala lo que falta por rellenar. */
export function sacudir(elemento: Element | null) {
  if (quieto.matches) return;
  elemento?.animate(
    { transform: [0, -7, 6, -4, 2, 0].map((x) => `translateX(${x}px)`) },
    { duration: 320, easing: 'ease-out' },
  );
}

/** Desvanece los elementos que se van a borrar. Devuelve cómo volver a mostrarlos. */
export async function desvanecer(elementos: Iterable<Element>): Promise<() => void> {
  if (quieto.matches) return () => {};
  const salidas = [...elementos].map((e) =>
    e.animate(
      { opacity: [1, 0], transform: ['none', 'scale(0.94)'] },
      { duration: SALIDA, easing: 'ease-in', fill: 'forwards' },
    ),
  );
  await Promise.allSettled(salidas.map((s) => s.finished));
  return () => salidas.forEach((s) => s.cancel());
}

/**
 * Cuando cambia el contenido de la lista, cada elemento se desliza hasta su sitio nuevo
 * y los que entran aparecen. Cada hijo tiene que llevar `data-id`.
 */
export function useRecolocar(lista: RefObject<HTMLElement | null>, contenido: unknown) {
  const sitios = useRef<Map<string, number>>(undefined);
  useLayoutEffect(() => {
    const antes = sitios.current;
    const ahora = new Map<string, number>();
    const elementos = [...lista.current!.children] as HTMLElement[];
    const origen = lista.current!.offsetTop;
    for (const e of elementos) ahora.set(e.dataset.id!, e.offsetTop - origen);
    sitios.current = ahora;
    if (!antes || quieto.matches) return;
    // Animar los que no se ven solo gastaría memoria.
    const aLaVista = elementos.filter((e) => {
      const { top, bottom } = e.getBoundingClientRect();
      return bottom > 0 && top < innerHeight;
    });
    for (const e of aLaVista) {
      const previo = antes.get(e.dataset.id!);
      const salto = (previo ?? 0) - ahora.get(e.dataset.id!)!;
      if (previo === undefined) {
        e.animate({ opacity: [0, 1] }, { duration: 220, easing: 'ease-out' });
      } else if (salto !== 0) {
        // Los que vienen de lejos no cruzan toda la pantalla.
        const desde = Math.max(-160, Math.min(160, salto));
        e.animate(
          { transform: [`translateY(${desde}px)`, 'none'] },
          { duration: 280, easing: SUAVE },
        );
      }
    }
  }, [lista, contenido]);
}
