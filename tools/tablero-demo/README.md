# Demo del Tablero

Compila el demo de `/lab/dashboard/`: el mismo componente del Tablero personal (`src/`, copia de `golimac/tablero`), con datos inventados, una base de datos en memoria (`demo/firebase-demo.js`), un reloj controlable (`demo/reloj.js`) y un guion del día (`demo/datos.js`).

- `src/Tablero.jsx` lleva cuatro retoques marcados por los eventos `demo-hora`, `demo-clima` y `demo-reiniciar`, y sin los botones de salir y pantalla encendida.
- Salida: `lab/dashboard/demo/` (se versiona, porque Vercel sirve la web tal cual).
- Para recompilar: instalar `package.json` y ejecutar `npm run demo`.
