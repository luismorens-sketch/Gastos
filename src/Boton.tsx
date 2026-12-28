import type { ComponentProps, CSSProperties } from 'react';

/*
 * Safari no deja vibrar a una página, pero el iPhone da un toque cuando un dedo cambia un
 * interruptor. Cada botón lleva encima una etiqueta transparente unida a uno invisible: el
 * toque llega al botón como siempre y, de paso, cambia el interruptor. Desde iOS 26.5 tiene
 * que ser un toque real; hacerlo desde el código ya no vibra.
 * Apple no lo documenta: si algún día deja de vibrar, los botones siguen funcionando igual.
 */
const vibra = /iPhone/.test(navigator.userAgent) && 'switch' in HTMLInputElement.prototype;

// En línea, para que ningún estilo de los formularios los alcance.
const ENCIMA: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'block',
  touchAction: 'manipulation',
};
const INVISIBLE: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  minHeight: 0,
  margin: 0,
  padding: 0,
  border: 0,
  visibility: 'hidden',
};

const interruptor = (
  <label aria-hidden="true" style={ENCIMA}>
    <input
      type="checkbox"
      {...{ switch: '' }}
      style={INVISIBLE}
      // Su clic es un segundo clic: no debe llegar al botón.
      onClick={(e) => e.stopPropagation()}
    />
  </label>
);

/** Un <button> que vibra al tocarlo en el iPhone. */
export function Boton({ children, type = 'button', ...resto }: ComponentProps<'button'>) {
  const contenido = (
    <>
      {children}
      {vibra && !resto.disabled && interruptor}
    </>
  );
  if (vibra && type === 'submit') {
    // La etiqueta se queda con el toque y el formulario no se enviaría solo.
    // El botón oculto es para que siga enviándose con Intro.
    return (
      <>
        <button type="submit" hidden disabled={resto.disabled} />
        <button {...resto} type="button" onClick={(e) => e.currentTarget.form?.requestSubmit()}>
          {contenido}
        </button>
      </>
    );
  }
  return (
    <button type={type} {...resto}>
      {contenido}
    </button>
  );
}
