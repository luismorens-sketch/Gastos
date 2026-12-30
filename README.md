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

- `src/App.tsx`: las pestañas. Cada una tiene su archivo: `Apuntar`, `Datos` (con `Editar` y `Ajustes`) y `Dashboard`.
- `src/filtros.ts` y `src/estadisticas.ts`: cálculos de Datos y del Dashboard, sin interfaz.
- `src/excel.ts` y `src/copia.ts`: el Excel que se exporta y la copia de seguridad (JSON).
- `src/Boton.tsx`: todos los botones, con su vibración en el iPhone. Úsalo en vez de `<button>`.
- `src/movimiento.ts`, `src/Plegable.tsx` y el final de `src/estilos.css`: las transiciones. Todo lo que se añada lleva la suya.
- `src/hojas.ts` y `src/importar.ts`: leer archivos de Excel o CSV y convertirlos en apuntes.
- `src/avisoCopia.ts`: cuándo recordar la copia.
- `src/categorias.ts` y `src/MisCategorias.tsx`: las categorías del usuario y cómo las cambia.
- `src/importe.ts`: teclado, céntimos y formato en euros.
- `src/colores.ts` y `src/MisColores.tsx`: los colores elegidos para gastos e ingresos, y sus tonos legibles en claro y en oscuro.
- `src/iconos.ts`: el catálogo de emoticonos, cuál se sugiere por el nombre y los elegidos.
- `src/modelo.ts`: qué es un apunte, y categorías.
- `src/almacen.ts`: guardado en el dispositivo (IndexedDB).

Si cambias el formato de los apuntes, sube la versión de la base de datos en
`src/almacen.ts` y migra lo que ya esté guardado. Las copias de seguridad antiguas
también tienen que poder leerse: mira `leerCopia` en `src/copia.ts`.
