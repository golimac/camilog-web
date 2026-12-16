# camilog · web personal de Camilo Galeano

Página estática en HTML, CSS y JavaScript, sin framework. Desplegada en Vercel (camilog.vercel.app, provisional).

## Ver en local
```
npx serve .
```
(Hace falta un servidor porque la página lee los archivos de `data/`.)

## Dónde se cambia cada cosa
| Qué | Archivo |
| --- | --- |
| Textos de la web (ES/EN) | `data/content.json` |
| Casos de Proyectos (texto, imágenes, enlaces) | `data/projects.json` |
| Correo, LinkedIn, rutas de los CV, umbral del Laboratorio | `data/config.json` |
| Piezas del Laboratorio creativo | `data/lab.json` (visible con 3 o más piezas; `?lab=1` para previsualizar) |
| Colecciones y temas del reproductor, descarga de Tono | `data/music.json` |

- En inglés, las traducciones marcadas con `TODO-REVISAR` esperan revisión.
- Para sumar imágenes a un caso: guarda los archivos en `img/` y agrégalos a `images` del caso en `projects.json`.
- Para activar los CV: sube los PDF a `cv/` y escribe sus rutas en `data/config.json`.
