# Tests PMP

App web instalable para practicar el examen PMP desde el móvil. Funciona sin conexión.

- 30 preguntas al día: un caso de 5, 2 de cálculo y el resto mezcladas, con el reparto del examen (33 % Personas, 41 % Procesos, 26 % Entorno de negocio).
- Simulacro corto de 60 preguntas en tres secciones, casos y ejercicios de cálculo con números nuevos.
- Diario con aciertos, fallos y áreas a mejorar.

Las preguntas son originales, escritas con Claude según el esquema del examen (ECO) de julio de 2026. **No son oficiales ni del PMI**, y el porcentaje de aciertos no predice el resultado del examen. PMP y PMBOK son marcas del Project Management Institute.

## Instalar en el móvil

- **iPhone:** abre la dirección en Safari, toca Compartir y «Añadir a pantalla de inicio».
- **Android:** abre la dirección en Chrome, toca el menú ⋮ y «Instalar aplicación» o «Añadir a pantalla de inicio».

El progreso se guarda solo en ese dispositivo. En Progreso puedes guardar una copia y restaurarla.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html`, `app.js` | Pantallas, reloj, corrección y diario |
| `calculo.js` | Generador de ejercicios de cálculo |
| `banco-*.json`, `casos*.json` | Preguntas y casos. No cambies los `id` ya usados |
| `sw.js`, `manifest.webmanifest`, `iconos/` | Instalación y uso sin conexión |

Para probarla: `python3 -m http.server` y abre `http://localhost:8000`. Después de cambiar algo, ejecuta `sh herramientas/version.sh` para que los móviles reciban la versión nueva.

Tipografías: Inter y Libre Caslon Text, con licencia SIL Open Font License 1.1.
