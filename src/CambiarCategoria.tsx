import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Boton } from './Boton';
import { useCategorias } from './categorias';
import { iconoDe, useIconos } from './iconos';
import { despedir } from './movimiento';
import { Plegable } from './Plegable';
import { conCategoria, OTROS, type Apunte } from './modelo';

interface Props {
  apuntes: Apunte[];
  cerrar: () => void;
  aplicar: (cambiados: Apunte[], categoria: string) => void;
}

export function CambiarCategoria({ apuntes, cerrar, aplicar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const categorias = useCategorias();
  const iconos = useIconos();
  const [categoria, setCategoria] = useState('');
  const [detalle, setDetalle] = useState('');

  useEffect(() => dialogo.current!.showModal(), []);

  const tipo = apuntes[0].tipo;
  // Gastos e ingresos tienen categorías distintas y aquí no se cambia el tipo.
  const mezcla = apuntes.some((a) => a.tipo !== tipo);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!categoria || !(await despedir(dialogo.current!))) return;
    aplicar(
      apuntes.map((a) => conCategoria(a, categoria, detalle)),
      categoria,
    );
  };

  return (
    <dialog
      ref={dialogo}
      className={`editar recategorizar ${tipo}`}
      onClose={cerrar}
      aria-labelledby="titulo-categoria"
    >
      <form onSubmit={enviar}>
        <p id="titulo-categoria">
          <b>{mezcla ? 'Hay gastos e ingresos' : 'Nueva categoría'}</b>
        </p>
        {mezcla ? (
          <p>Tienen categorías distintas. Selecciona solo gastos o solo ingresos para cambiarla.</p>
        ) : (
          <div className="opciones" role="group" aria-label="Categorías disponibles">
            {categorias[tipo].map((c) => (
              <Boton
                key={c}
                type="button"
                aria-pressed={categoria === c}
                onClick={() => setCategoria(c)}
              >
                <i className="icono" aria-hidden="true">
                  {iconoDe(iconos, tipo, c)}
                </i>
                {c}
              </Boton>
            ))}
          </div>
        )}
        <Plegable abierto={categoria === OTROS}>
          <label>
            De qué se trata (opcional)
            <input maxLength={80} value={detalle} onChange={(e) => setDetalle(e.target.value)} />
          </label>
        </Plegable>
        <div>
          <Boton type="button" onClick={() => despedir(dialogo.current!)}>
            {mezcla ? 'Entendido' : 'Cancelar'}
          </Boton>
          {!mezcla && (
            <Boton type="submit" className="principal" disabled={!categoria}>
              Cambiar {apuntes.length}
            </Boton>
          )}
        </div>
      </form>
    </dialog>
  );
}
