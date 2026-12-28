# Gastos

App web para apuntar gastos e ingresos desde el iPhone en pocos toques. Se instala
desde Safari en la pantalla de inicio, funciona sin conexión y guarda los datos
solo en el dispositivo: no hay servidor.

## Desarrollo

```
npm install
npm run dev     # servidor local
npm test        # pruebas del teclado y los importes
npm run build   # versión para publicar, en dist/
```

Cada cambio en `main` se publica en GitHub Pages. La primera vez hay que elegir
**Settings → Pages → Source → GitHub Actions**.

## Estructura

- `src/App.tsx`: la pantalla de apuntar.
- `src/importe.ts`: teclado, céntimos y formato en euros.
- `src/modelo.ts`: qué es un apunte, categorías y formas de pago.
- `src/datos.ts`: guardado en el dispositivo (IndexedDB).

Si cambias el formato de los apuntes, sube la versión de la base de datos en
`src/datos.ts` y migra lo que ya esté guardado.
