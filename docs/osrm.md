# OSRM: cálculo de rutas sobre las calles reales de Loja (RUT-1)

## 1. Qué es OSRM

**OSRM** (*Open Source Routing Machine*) es un motor de ruteo de código abierto. Recibe dos o más
coordenadas y devuelve el recorrido más corto **por las calles reales**, usando los datos de
**OpenStreetMap (OSM)**, el mapa libre y colaborativo del mundo.

En este proyecto cumple dos funciones:

| Función | Antes (red de prueba) | Con OSRM |
|---|---|---|
| Geometría de las líneas | Cuadrícula 7 × 7 inventada (`shared/redLoja.js`) | Calles reales de Loja |
| Distancia y tiempo esperado | Calculados con Haversine y velocidad de referencia | Distancia y duración que entrega OSRM |

El grafo propio, el montículo mínimo y Dijkstra (`server/src/rutas/`) **se conservan**: se usan
para evaluar y optimizar con los tiempos observados por telemetría, y como punto de comparación
en el benchmark RUT-9.

## 2. Formato de la petición

```
GET https://router.project-osrm.org/route/v1/driving/{lng1},{lat1};{lng2},{lat2}?opciones
```

| Parte | Significado |
|---|---|
| `route` | Servicio de cálculo de ruta entre puntos. |
| `v1` | Versión de la API. |
| `driving` | Perfil de vehículo (automóvil). |
| `{lng},{lat}` | Coordenadas separadas por `;`. **Orden longitud, latitud** (al revés que Leaflet y Google Maps). |
| `overview=full` | Devuelve la geometría completa, sin simplificar. |
| `geometries=geojson` | Geometría como lista de pares `[lng, lat]` (formato GeoJSON). |
| `alternatives=true` | Pide rutas alternativas, si existen. |
| `steps=true` | Agrega las maniobras (giros, nombres de calle) por tramo. |

Se pueden enviar más de dos puntos (paradas intermedias); OSRM devuelve un `leg` por cada par de
puntos consecutivos.

## 3. Petición de prueba en Loja

Del sector del Parque Central al sur de la ciudad (coordenadas aproximadas):

```
https://router.project-osrm.org/route/v1/driving/-79.2014,-3.9960;-79.1990,-4.0320?overview=full&geometries=geojson&alternatives=true&steps=false
```

Resumen de la respuesta obtenida (28/11/2026):

| Campo | Valor |
|---|---|
| `code` | `"Ok"` |
| Rutas devueltas | 1 (no hubo alternativa para este par) |
| `distance` | 4543.6 m |
| `duration` | 452.8 s (≈ 7,5 min) |
| Puntos en `geometry.coordinates` | 89 |
| Waypoint 1 | Calle Bernardo Valdivieso, ajustado 6,3 m |
| Waypoint 2 | Avenida Eduardo Kingman, ajustado 11,4 m |

## 4. Estructura de la respuesta

```json
{
  "code": "Ok",
  "routes": [
    {
      "distance": 4543.6,
      "duration": 452.8,
      "weight_name": "routability",
      "geometry": {
        "type": "LineString",
        "coordinates": [[-79.201343, -3.995996], [-79.201396, -3.995168], [-79.200327, -3.995103]]
      },
      "legs": [{ "distance": 4543.6, "duration": 452.8, "summary": "" }]
    }
  ],
  "waypoints": [
    { "name": "Bernardo Valdivieso", "location": [-79.201343, -3.995996], "distance": 6.35 },
    { "name": "Avenida Eduardo Kingman", "location": [-79.198899, -4.03202], "distance": 11.43 }
  ]
}
```
*(La lista `coordinates` está recortada a 3 de los 89 puntos.)*

| Campo | Significado | Uso en el proyecto |
|---|---|---|
| `code` | `"Ok"` si se calculó la ruta; otro valor indica error (`NoRoute`, `InvalidQuery`…). | Validar antes de usar la respuesta. |
| `routes` | Lista de rutas; la primera es la recomendada y las demás son alternativas. | `routes[0]` = ruta base; el resto para RUT-8. |
| `distance` | Longitud total en **metros**. | Kilómetros recorridos y emisiones (RUT-7). |
| `duration` | Tiempo estimado en **segundos** con tráfico libre. | Tiempo esperado contra el que se compara el real (RUT-5). |
| `geometry.coordinates` | Puntos `[lng, lat]` que dibujan la ruta sobre las calles. | Dividir en tramos (RUT-4), mover buses (SIM) y dibujar en el mapa (DASH). |
| `legs` | Un tramo por cada par de puntos consecutivos de la petición. | Con paradas como puntos intermedios: un `leg` = trayecto entre dos paradas. |
| `waypoints` | Los puntos enviados, ajustados a la calle más cercana. | `distance` indica cuánto se movió el punto; `name` es la calle. |

## 5. Limitaciones

- **`duration` no considera tráfico ni semáforos.** Asume flujo libre. La diferencia entre esta
  duración y el tiempo real de la telemetría es justamente lo que mide el evaluador (RUT-5).
- **Servidor público de demostración.** `router.project-osrm.org` es para pruebas: tiene límite de
  uso (aprox. una petición por segundo) y puede no responder. Por eso:
  - el cliente guardará las rutas ya pedidas (caché) y
  - las pruebas usarán una respuesta guardada en archivo, sin internet (RUT-3).
- **Perfil de automóvil.** No existe perfil de bus; puede tomar calles por donde no pasa el SITU.
  Se controla enviando como puntos intermedios las paradas reales de cada línea.
- **Orden de coordenadas.** OSRM usa `[lng, lat]`; el resto del proyecto (`shared/geo.js`, Leaflet)
  usa `lat, lng`. La conversión se hace en un solo lugar: `rutas/clienteOSRM.js` (RUT-2).

## 6. Glosario

- **Motor de ruteo:** programa que calcula el camino entre dos puntos sobre una red de calles.
- **API:** dirección web a la que un programa envía una petición y recibe datos como respuesta.
- **GeoJSON:** formato estándar en JSON para representar puntos, líneas y polígonos geográficos.
- **Waypoint:** punto de paso de una ruta (origen, paradas intermedias o destino).
- **Caché:** copia guardada de una respuesta para no volver a pedirla.

## Referencias

[1] Project OSRM, "OSRM API Documentation." [En línea]. Disponible: https://project-osrm.org/docs/v5.24.0/api/
[2] OpenStreetMap contributors, "OpenStreetMap." [En línea]. Disponible: https://www.openstreetmap.org