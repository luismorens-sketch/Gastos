import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Más que la transición de .plegable en estilos.css. */
const CIERRE = 300;

/** Se abre y se cierra deslizándose. Al cerrarse sigue mostrando lo último que tenía. */
export function Plegable({ abierto, children }: { abierto: boolean; children: ReactNode }) {
  const ultimo = useRef(children);
  const [presente, setPresente] = useState(abierto);

  useEffect(() => {
    if (abierto) {
      ultimo.current = children;
      setPresente(true);
    }
  });

  useEffect(() => {
    if (abierto) return;
    const espera = setTimeout(() => setPresente(false), CIERRE);
    return () => clearTimeout(espera);
  }, [abierto]);

  return (
    <div className={`plegable${abierto ? ' abierto' : ''}`} inert={!abierto}>
      <div>{abierto ? children : presente && ultimo.current}</div>
    </div>
  );
}
