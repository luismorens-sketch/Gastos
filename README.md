# Gastos

App web para apuntar gastos e ingresos desde el iPhone en pocos toques. Se instala
desde Safari en la pantalla de inicio, funciona sin conexión y guarda los datos
solo en el dispositivo: no hay servidor.

## Desarrollo

```
npm install
npm run dev     # servidor local
npm test        # pruebas de importes, filtros y estadísticas
npm run build   # versión para publicar, en dist/
```

Cada cambio en `main` se publica en GitHub Pages. La primera vez hay que elegir
**Settings → Pages → Source → GitHub Actions**.

## Estructura

- `src/App.tsx`: las pestañas. Cada una tiene su archivo: `Apuntar`, `Datos` (con `Editar`) y `Dashboard`.
- `src/filtros.ts` y `src/estadisticas.ts`: cálculos de Datos y del Dashboard, sin interfaz.
- `src/importe.ts`: teclado, céntimos y formato en euros.
- `src/modelo.ts`: qué es un apunte, categorías y formas de pago.
- `src/almacen.ts`: guardado en el dispositivo (IndexedDB).

Si cambias el formato de los apuntes, sube la versión de la base de datos en
`src/almacen.ts` y migra lo que ya esté guardado.
