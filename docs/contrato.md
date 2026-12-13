# Contrato de datos

Conexión a `http://localhost:3000` con Socket.io, indicando el rol:

```js
io(URL, { query: { rol: 'simulador' } });
io(URL, { query: { rol: 'dashboard' } });
```

## Simulador → servidor

`telemetria` — una trama por unidad y ciclo. Es un objeto JSON con **ocho campos, todos obligatorios**. `zona` es el único que puede valer `null`, pero la clave siempre debe estar presente.

| Campo | Tipo | Unidad | Ejemplo | Validación | Descripción |
|---|---|---|---|---|---|
| `unidadId` | entero | — | `57` | 1 a 4 294 967 295 | Identifica al bus. |
| `rutaId` | entero | — | `1` | entero ≥ 0 que corresponda a una línea de la red (hoy 0 a 3) | Ruta del SITU que recorre la unidad. Es el mismo identificador que `lineaId` en los eventos `rutas` y `evaluacion` (0 = L1, 1 = L2, 2 = L3, 3 = L4). |
| `lat` | número | grados decimales | `-3.9925` | −90 a 90 | Latitud de la unidad. |
| `lng` | número | grados decimales | `-79.2040` | −180 a 180 | Longitud de la unidad. |
| `velocidad` | número | km/h | `18.4` | 0 a 120 | Velocidad en el momento de la trama. |
| `detenido` | booleano | — | `false` | `true` o `false`; si es `true`, `velocidad` debe ser 0 | Indica si la unidad está detenida (por ejemplo, en una parada). |
| `zona` | texto o `null` | — | `"eje-norte-sur"` | texto no vacío o `null` | Identificador de la zona de congestión en la que está la unidad; `null` si no está en ninguna. |
| `ts` | número | milisegundos desde 1970 (`Date.now()`) | `1796360987490` | finito y mayor que 0 | Momento en que se generó la trama. |

**Zonas de congestión definidas** (`shared/zonasCongestion.js`, evaluadas con `zonaEn(lat, lon, hora)`):

| `zona` | Sector en Loja | Factor vel. | Horarios pico activos |
|---|---|---|---|
| `"centro-historico"` | Centro Histórico (10 de Agosto y Bolívar, radio 450 m) | `0.40` | 07:00–09:00, 12:00–14:00, 17:30–19:30 |
| `"terminal-terrestre"` | Sector Terminal Terrestre y Av. 8 de Diciembre (radio 350 m) | `0.45` | 06:30–09:00, 12:00–14:00, 17:00–19:30 |
| `"mercado-mayorista"` | Sector Mercado Mayorista y Av. Occidental (radio 350 m) | `0.50` | 06:00–10:00, 12:00–14:00 |
| `"redondel-soldado"` | Redondel El Soldado y Av. Universitaria (radio 300 m) | `0.45` | 07:00–08:30, 12:30–14:00, 17:30–19:00 |
| `"sector-la-argelia"` | Acceso Sur / UNL — Sector La Argelia (radio 400 m) | `0.50` | 07:00–08:30, 12:30–14:00, 17:30–19:00 |
| `null` | Fuera de estas áreas o fuera de los horarios pico establecidos. | `1.00` | Todo el día |



### Ejemplo completo de trama

Unidad en movimiento dentro de una zona de congestión:

```json
{
  "unidadId": 57,
  "rutaId": 1,
  "lat": -3.9925,
  "lng": -79.204,
  "velocidad": 18.4,
  "detenido": false,
  "zona": "centro-historico",
  "ts": 1796360987490
}
```

Unidad detenida en una parada, fuera de las zonas de congestión:

```json
{
  "unidadId": 12,
  "rutaId": 0,
  "lat": -3.996,
  "lng": -79.2145,
  "velocidad": 0,
  "detenido": true,
  "zona": null,
  "ts": 1796360988490
}
```

Una trama a la que le falte un campo, tenga un valor fuera de rango o incumpla la regla de `detenido` es inválida: el servidor la descarta y la suma al contador `invalidas`.

## Servidor → simulador

| Evento | Cuándo | Contenido |
|---|---|---|
| `rutas` | al conectar (una vez por línea) y en cada cambio de escenario | `lineaId`, `nodos` (recorrido vigente), `paradas` |

## Servidor → dashboard

| Evento | Frecuencia | Contenido |
|---|---|---|
| `red` | al conectar y en cada cambio de escenario | `nodos`, `tramos` y `lineas` (recorridos vigentes) de la red vial |
| `escenarios` | al conectar y tras cada acción | `puedeDeshacer`, `puedeRehacer`, `historial` y `rehacer` (`lineaId`, `descripcion`, `ts`), desde el más reciente |
| `escenarioActual` | al conectar y tras cada acción | Estado actual del escenario: `puedeDeshacer`, `puedeRehacer`, `historial` y `rehacer` |
| `escenarios:error` | si una acción no aplica | mensaje de texto |
| `posiciones` | scenario: `puedeDe1 s | Lista de buses: `[{ id, lat, lon, rutaId, velocidad }]` |
| `zonas` | 1 s | Lista de zonas de congestión activas: `[{ id, nombre, lat, lon, radioM, factorVelocidad }]` |
| `metricas` | 1 s | `ts`, `tramasPorSegundo`, `latenciaPromedio`, `latenciaMax`, `heapUsed`, `arrayBuffers`, `rss`, `tam`, `capacidad`, `perdidas`, `invalidas`, `recibidasTotal`, `unidadesActivas`, `pasadasRegistradas` |
| `flota` | 1 s | `unidades`: `[unidadId, linea, lat, lng, velocidad]` por unidad |
| `recomendacion` | en respuesta a `recomendacion:pedir` (RUT-8) | `trayectoId`, `hora`, `original` y `recomendada` (`km`, `minutos`, `kgCO2`), `ahorroKgCO2`, `ahorroPorcentaje`, `tramosCongestionados`, `tramosCambiados`, `tramos` (por tramo: `a`, `b`, `original`, `recomendada` con `coordenadas` si cambia, `cambia`, `ahorroKgCO2`), `desvios` (`desde`, `hasta`, `paradasOmitidas`, `original`, `recomendada` con `coordenadas`, `ahorroKgCO2`) y `paradasOmitidas` |
| `recomendacion:error` | si el trayecto no existe u OSRM falla | mensaje de texto |
| `evaluacion` | 5 s y tras cada acción de escenario | `lineas` (indicadores actuales, ruta propuesta, diferencia, `modificada` y `original` cuando la línea cambió) y `velocidadTramos` (km/h por tramo o `null`) |

Formato de las cuatro métricas de rendimiento dentro de `metricas`:

| Campo | Tipo | Unidad | Descripción |
|---|---|---|---|
| `latenciaPromedio` | número | ms | Promedio de la latencia desde la emisión de cada trama procesada hasta su consumo. |
| `tramasPorSegundo` | número entero | tramas/s | Tramas procesadas durante el intervalo, dividido entre su duración. |
| `heapUsed` | número entero | bytes | Memoria heap usada según `process.memoryUsage().heapUsed`. |
| `invalidas` | número entero | tramas | Tramas descartadas por validación desde el inicio del servidor. |

## Dashboard → servidor

| Evento | Dato | Acción |
|---|---|---|
| `escenarios:aplicar` | `lineaId` | Aplica la ruta propuesta de la línea |
| `escenarios:restaurar` | `lineaId` | Vuelve al recorrido original (queda en el historial) |
| `escenarios:deshacer` | — | Revierte el último cambio |
| `escenarios:rehacer` | — | Vuelve a aplicar el último cambio revertido |
| `recomendacion:pedir` | `{ trayectoId, hora? }`, p. ej. `{ trayectoId: 'L2_Ida', hora: 7.5 }` | Calcula la ruta de menor emisión del trayecto (RUT-8); sin `hora` usa la hora actual. Responde con `recomendacion` |
| `cambiarEscenario` | `lineaId` o `{ lineaId, descripcion }` | Alias de compatibilidad para aplicar la ruta propuesta de una línea |
