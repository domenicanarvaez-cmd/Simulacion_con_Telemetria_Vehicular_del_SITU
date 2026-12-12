# Telemetría SITU

Simulación de telemetría vehicular del SITU en tiempo real con buffer circular para la evaluación y optimización de rutas en Loja.

Proyecto ABP · Grupo 3 · Estructura de Datos · Carrera de Computación, UNL
Docente: Ing. Cristian Ramiro Narváez Guillén
Integrantes: Dario Chillogallo, Domenica Narvaez, Jose Maldonado, Jahir Campoverde, Galo Benitez

## Requisitos

- Node.js 20 o superior (probado con Node 22 y 24).
- Navegador web.

## Instalación

Desde la carpeta del proyecto:

```bash
npm install
```

Instala de una vez las dependencias del servidor, del simulador y del dashboard (npm workspaces).

## Ejecución

```bash
npm run dev
```

Inicia el servidor (puerto 3000), el simulador (234 unidades a 1 trama/s) y el dashboard (http://localhost:5173), que se abre en el navegador. Para detener todo: `Ctrl + C`.

Las líneas empiezan a mostrar mediciones propias después de 1 o 2 minutos, cuando las unidades completan sus primeros tramos.

En la tabla de evaluación, **Aplicar propuesta** cambia el recorrido de una línea en la simulación: el servidor reconstruye su lista doblemente enlazada, el simulador reubica sus unidades y la nueva ruta se mide con su propia telemetría. Los botones **Deshacer** y **Rehacer** revierten o repiten el último cambio (dos pilas), y **Restaurar original** vuelve al recorrido inicial como un cambio más del historial.

Cada parte también se puede iniciar por separado, en terminales distintas:

```bash
npm run servidor
npm run simulador
npm run dashboard
```

Prueba de estrés (1 000 tramas/s con 5 % de tramas inválidas), con el servidor encendido:

```bash
npm run estres
```
## Simulador

Simula las unidades de transporte del SITU en Loja (`simulator/index.js`).
Cada unidad recorre su línea tramo a tramo, ida y vuelta, con velocidad
variable según la congestión de cada calle y detenciones en las paradas.
Un único temporizador mueve todas las unidades y envía su telemetría al
servidor por Socket.IO.

### Cómo ejecutarlo

El servidor debe estar encendido antes de iniciar el simulador. Con el
proyecto ya instalado (ver Instalación), en dos terminales:

```bash
npm run servidor      # terminal 1: servidor en http://localhost:3000
npm run simulador     # terminal 2: simulador
```

Al conectarse, el simulador muestra:

```
Simulador conectado a http://localhost:3000: 234 unidades × 1 Hz = 234 tramas/s
```

Si el servidor no está encendido, el simulador repite
`Sin conexión con http://localhost:3000` hasta que lo esté. Para detenerlo:
`Ctrl + C`.

### Parámetros

Se pasan al ejecutarlo directamente: `node simulator/index.js --unidades 100 --hz 10`.

| Parámetro | Por defecto | Descripción |
|---|---|---|
| `--unidades` | 234 | Cantidad de unidades simuladas |
| `--hz` | 1 | Tramas por segundo que envía cada unidad |
| `--duracion` | 0 | Duración en segundos (0 = sin límite) |
| `--invalidas` | 0 | Proporción de tramas defectuosas (0.05 = 5 %) |
| `--url` | `http://localhost:3000` | Dirección del servidor |
| `--busesporruta` | 0 | Buses por cada línea (L2, L7 y L10). Si es mayor que 0, reemplaza a `--unidades` |
| `--intervalo` | 0 | Segundos entre tramas de cada unidad. Si es mayor que 0, reemplaza a `--hz` |
| `--hora` | hora real | Fuerza la hora (0 a 23.99) para probar las zonas de congestión |
| `--semaforo` | 0.01 | Probabilidad por segundo de detenerse en una zona de congestión (0 lo desactiva) |
| `--paradamin` | 5 | Segundos mínimos de detención en cada parada |
| `--paradamax` | 12 | Segundos máximos de detención en cada parada |
| `--depurar` | 0 | Con 1, muestra en consola el avance de la unidad 1 |
| `--circular` | 0 | Con 1 agrega el circuito de prueba circular C1 (las líneas reales son todas lineales) |

### Qué genera

Un evento `telemetria` por unidad en cada ciclo, con esta trama:

```json
{ "unidadId": 7, "rutaId": 1, "lat": -3.99, "lng": -79.2, "velocidad": 31.4, "detenido": false, "zona": null, "ts": 1796409534104 }
```

| Campo | Descripción |
|---|---|
| `unidadId` | Identificador de la unidad (1 a N) |
| `lat`, `lng` | Posición en grados |
| `velocidad` | Velocidad en km/h, con un decimal |
| `ts` | Marca de tiempo en milisegundos |

Con `--invalidas` envía además tramas defectuosas a propósito (campos
faltantes, coordenadas fuera de rango, velocidad negativa o texto corrupto)
para probar la validación del servidor.

### Cada cuánto envía tramas

Cada unidad envía una trama cada `1000 / hz` ms. Con los valores por defecto
es una trama por segundo por unidad, es decir, 234 tramas/s en total
(`unidades × hz`). La prueba de estrés (`npm run estres`) sube la carga a
100 unidades × 10 Hz = 1 000 tramas/s.

### Cambios de ruta

El simulador escucha el evento `rutas`. Cuando el servidor cambia el recorrido
de una línea (botón **Aplicar propuesta** del dashboard), las unidades de esa
línea se reubican en el nodo más cercano del nuevo recorrido y continúan desde
ahí.

### Funciones principales

| Función | Recibe | Qué hace | Produce |
|---|---|---|---|
| `argumento(nombre, porDefecto)` | nombre del parámetro y valor por defecto | Lee `--nombre valor` de la línea de comandos | El valor leído o el valor por defecto |
| `construirRuta(nodos, paradas)` | nodos y paradas de una línea | Arma la lista doblemente enlazada del recorrido y marca las paradas | Una `ListaDoble` |
| `tramoActual(i)` | índice de la unidad | Busca el tramo que recorre según su nodo de origen y su sentido | El tramo (con `km` y `congestion`) |
| `ubicar(i)` | índice de la unidad | Interpola la posición entre el nodo de origen y el siguiente | Actualiza `lat[i]` y `lng[i]` |
| `mover(i, dt)` | unidad y segundos transcurridos | Espera si está en parada; si no, calcula la velocidad, avanza y cambia de nodo o de sentido al terminar el tramo | Actualiza velocidad, avance, nodo y posición |
| `cambiarRuta({ lineaId, nodos, paradas })` | recorrido nuevo enviado por el servidor | Reconstruye la ruta y reubica las unidades de esa línea en el nodo más cercano | Actualiza `rutas` e imprime un aviso |
| `tramaInvalida(i)` | índice de la unidad | Genera una trama defectuosa de uno de cuatro tipos | Un objeto incompleto o fuera de rango, o texto corrupto |

La velocidad de cada unidad es `35 km/h × congestión del tramo × ruido (0,85 a 1,15)`,
con tope de 50 km/h. En cada parada espera entre 5 y 12 segundos. El estado de las
unidades se guarda en arreglos tipados (`Float64Array`, `Int8Array`) para ahorrar memoria.

## Mapa de Loja con OpenStreetMap

El dashboard incorpora un mapa geográfico interactivo de la ciudad
de Loja, Ecuador, utilizando OpenStreetMap y las librerías
Leaflet y React Leaflet.

### Características

- Muestra inicialmente la zona de Loja, centrada en las coordenadas
  -3.99 de latitud y -79.20 de longitud.
- Permite acercar y alejar la visualización mediante los controles
  de zoom.
- Permite desplazarse por el mapa mediante el arrastre del ratón.
- Utiliza las capas cartográficas de OpenStreetMap.
- Incluye la atribución correspondiente a OpenStreetMap contributors.

### Implementación

- **Mapa.jsx:** contiene el componente del mapa geográfico y configura
  su ubicación inicial, nivel de zoom y capa cartográfica.
- **main.jsx:** importa la hoja de estilos de Leaflet.
- **estilos.css:** establece las dimensiones y presentación del mapa.

Se requiere conexión a Internet para cargar las imágenes
cartográficas de OpenStreetMap.

## Pruebas

```bash
npm test                    # pruebas unitarias
npm run test:defensa        # 15 casos de defensa AA3-U2
npm run bench:complejidad   # RNF-01: costo por operación frente a la capacidad
npm run bench:gc            # RNF-07: arreglo dinámico frente a BufferCircular
npm run bench:dijkstra      # RNF-09: tiempo de Dijkstra frente al tamaño del grafo
npm run bench:heap          # AA3: Top-k con Heap frente a MergeSort completo
```

## Estructura

```
telemetria-situ/
├── shared/            Código común: ListaDoble, red vial de prueba, geodesia
├── server/
│   ├── src/
│   │   ├── index.js           Arranque y eventos de Socket.io
│   │   ├── ingesta.js         Procesador y consumidor con dependencias inyectadas
│   │   ├── BufferCircular.js  Cola circular de capacidad fija
│   │   ├── validacion.js      Validación de tramas
│   │   ├── Metricas.js        Latencia, tramas por segundo y memoria
│   │   ├── config.js          Parámetros
│   │   ├── flota/             Seguimiento de unidades y asignación de tramos
│   │   ├── rutas/             Grafo, MonticuloMin, AcumuladorTramos, EvaluadorRutas, emisiones
│   │   └── escenarios/        Pila y GestorEscenarios (Deshacer y Rehacer)
│   └── test/                  Pruebas unitarias (node:test)
├── simulator/         Simulador de unidades sobre la red vial
├── client/            Dashboard (React + Vite + Chart.js)
├── benchmarks/        Pruebas de complejidad, del Garbage Collector y de Dijkstra
└── docs/              Contrato de datos, decisiones y diagrama de arquitectura
```

## Limitaciones actuales

- La red vial es una cuadrícula de prueba del centro de Loja (`shared/redLoja.js`); se reemplazará por la red de OpenStreetMap y el trazado real de las líneas.
- Los factores de consumo de combustible son provisionales (`server/src/config.js`) hasta contar con los datos del Consorcio.
- Dijkstra minimiza solo el tiempo; una ruta más rápida puede ser más larga y emitir más CO₂.
- El historial de escenarios vive en memoria: se pierde al reiniciar el servidor.
