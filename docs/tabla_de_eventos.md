# Eventos Socket.io

| Nombre | Dirección | Datos |
|---|---|---|
| `telemetria` | Simulador → servidor | Trama con `unidadId`, `rutaId`, `lat`, `lng`, `velocidad`, `detenido`, `zona` y `ts`. |
| `rutas` | Servidor → simulador | `lineaId`, `nodos` y `paradas` del recorrido vigente. |
| `red` | Servidor → dashboard | `nodos`, `tramos` y `lineas` de la red vial vigente. |
| `posiciones` | Servidor → dashboard | Lista `[{ id, lat, lon, rutaId, velocidad }]` con la posición actual de cada bus. |
| `zonas` | Servidor → dashboard | Lista `[{ id, nombre, lat, lon, radioM, factorVelocidad }]` con las zonas de congestión activas. |
| `metricas` | Servidor → dashboard | `ts`, `tramasPorSegundo`, `latenciaPromedio`, `latenciaMax`, `heapUsed`, `arrayBuffers`, `rss`, `tam`, `capacidad`, `perdidas`, `invalidas`, `recibidasTotal`, `unidadesActivas` y `pasadasRegistradas`. |
| `flota` | Servidor → dashboard | `{ unidades }`, donde cada elemento es `[unidadId, linea, lat, lng, velocidad]`. |
| `evaluacion` | Servidor → dashboard | `lineas` con indicadores y rutas propuestas, además de `velocidadTramos`. |
| `escenarios` | Servidor → dashboard | Estado: `puedeDeshacer`, `puedeRehacer`, `historial` y `rehacer`. |
| `escenarioActual` | Servidor → dashboard | Estado actual del escenario: `puedeDeshacer`, `puedeRehacer`, `historial` y `rehacer`. |
| `escenarios:error` | Servidor → dashboard | Mensaje de texto con el error de la acción de escenario. |
| `escenarios:aplicar` | Dashboard → servidor | `lineaId` de la línea cuya ruta propuesta se aplica. |
| `cambiarEscenario` | Dashboard → servidor | `lineaId`, o `{ lineaId, descripcion }`, para aplicar la ruta propuesta. |
| `escenarios:restaurar` | Dashboard → servidor | `lineaId` de la línea que vuelve al recorrido original. |
| `escenarios:deshacer` | Dashboard → servidor | Sin datos; revierte el último cambio. |
| `deshacer` | Dashboard → servidor | Sin datos; alias de compatibilidad de `escenarios:deshacer`. |
| `escenarios:rehacer` | Dashboard → servidor | Sin datos; vuelve a aplicar el último cambio revertido. |
| `rehacer` | Dashboard → servidor | Sin datos; alias de compatibilidad de `escenarios:rehacer`. |
