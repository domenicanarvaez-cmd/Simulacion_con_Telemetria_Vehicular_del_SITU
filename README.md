# Telemetría SITU

Simulación de telemetría vehicular del Sistema Integrado de Transporte Urbano (SITU) en tiempo real con buffer circular, algoritmos de ordenación, búsqueda y colas de prioridad para la evaluación y optimización de rutas en Loja, Ecuador.

* **Proyecto ABP:** Unidad 2 — Consolidación (AA1, AA2, AA3 y AA4)
* **Asignatura:** Estructura de Datos · Carrera de Computación, Universidad Nacional de Loja (UNL)
* **Docente:** Ing. Cristian Ramiro Narváez Guillén
* **Grupo:** Grupo 03
* **Integrantes:** Dario Chillogallo, Domenica Narvaez, Jose Maldonado, Jahir Campoverde, Galo Benitez
* **Versión Base (Code Freeze U2):** [`v2.0.0-codefreeze`](https://github.com/domenicanarvaez-cmd/Simulacion_con_Telemetria_Vehicular_del_SITU/releases/tag/v2.0.0-codefreeze)

---

## Objetivo del Proyecto

Implementar, integrar y evaluar experimentalmente estructuras de datos fundamentales aplicadas a un flujo continuo de telemetría vehicular del SITU en Loja:

* **Ingesta y red vial:** `BufferCircular` de capacidad fija ($O(1)$), `ListaDoble` para recorridos de líneas, `Grafo` con lista de adyacencia y `Pila` para historial de escenarios (*Deshacer / Rehacer*).
* **AA1 — Ordenación:** `MergeSort` y `QuickSort` implementados desde cero con comparadores externos y benchmarking de tiempo y memoria (`resultados.csv`).
* **AA2 — Búsqueda:** `busquedaSecuencial` y `busquedaBinaria` en memoria y sobre almacenamiento indexado en disco (`datos.jsonl`), evaluando comparaciones, tiempo y uso de CPU (`resultados_busqueda.csv`).
* **AA3 — Colas de Prioridad (Heap):** `Heap` binario y `ColaPrioridad` integrados al flujo del buffer circular para priorizar unidades críticas frente a ordenación completa (`resultados_heap.csv`).

---

## Requisitos

* **Node.js:** versión `20` o superior (probado en Node 22 LTS y Node 24).
* **npm:** incluido con Node.js (soporte para *npm workspaces*).
* **Git** y un **navegador web** moderno (para el dashboard en `http://localhost:5173`).

---

## Instalación paso a paso

1. **Clonar el repositorio:**

```bash
git clone [https://github.com/domenicanarvaez-cmd/Simulacion_con_Telemetria_Vehicular_del_SITU.git](https://github.com/domenicanarvaez-cmd/Simulacion_con_Telemetria_Vehicular_del_SITU.git)
cd Simulacion_con_Telemetria_Vehicular_del_SITU
```



2. **Instalar dependencias:**
```bash
comando: "npm install" 
```
Instala dependencias de los workspaces: server, simulatoe y client

## Ejecución del proyecto  

1. Sistema completo (servidor + simulador + dashboard)
```bash
npm run dev
```
Inicia simultáneamente el servidor (http://localhost:3000), el simulador (234 unidades a 1 trama/s) y el dashboard web (http://localhost:5173), que se abre automáticamente en el navegador. Para detener todos los procesos: Ctrl + C.

2. Componentes por separado (en terminales distintas)
```bash
npm run servidor
npm run simulador
npm run dashboard
```
3. Prueba de estrés (1 000 tramas/s con 5 % de tramas inválidas)
Con el servidor encendido, ejecutar en otra terminal:
```bash
npm run estres
```

# Pruebas y benchmarks (AA1, AA2 y AA3)

**Pruebas unitarias y guia de defensa**
```bash

npm test                 # Ejecuta todas las pruebas unitarias del servidor (node:test)
npm run test:defensa     # Ejecuta los 15 casos de prueba consolidados para defensa U2
```

**Benchmarks de algoritmos (AA1, AA2 y AA3)**
```bash
# AA1: Ordenación (MergeSort vs QuickSort)
npm run bench:ordenamiento      # Genera resultados.csv con tiempos y memoria
npm run demo:ordenamiento       # Demostración de ordenación multicriterio (MergeSort / QuickSort)

# AA2: Búsqueda (Secuencial vs Binaria)
npm run bench:busqueda          # Genera resultados_busqueda.csv (memoria y archivo indexado)
npm run bench:busqueda:casos    # Tabla comparativa de mejor, promedio y peor caso

# AA3: Cola de prioridad (Heap)
npm run bench:heap              # Genera resultados_heap.csv (Top-k con Heap vs MergeSort completo)
```

**Benchmarks de requisitos no funcionales (RNF)**
```bash
npm run bench:complejidad   # RNF-01: costo O(1) del BufferCircular frente a capacidad
npm run bench:gc            # RNF-07: impacto del Garbage Collector (arreglo vs BufferCircular)
npm run bench:dijkstra      # RNF-09: tiempo de Dijkstra con montículo mínimo frente al grafo
```

**Estructura de carpetas**
```bash
Simulacion_con_Telemetria_Vehicular_del_SITU/
├── benchmarks/                     # Benchmarks de requisitos no funcionales (RNF-01, RNF-07, RNF-09)
├── client/                         # Dashboard web interactivo (React + Vite + Chart.js)
│   └── src/
│       └── componentes/            # MapaFlota, GraficoSerie, Indicadores, TablaEvaluacion, PanelEscenarios
├── docs/                           # Documentación técnica, arquitectura, contrato, IEEE y declaración de IA
├── pruebas/                        # Matriz de pruebas y ejecutor consolidado de defensa (defensa.js)
├── server/                         # Servidor Node.js + Socket.io, estructuras de datos y algoritmos
│   ├── src/
│   │   ├── BufferCircular.js       # Cola circular de capacidad fija con arreglos tipados O(1)
│   │   ├── index.js                # Servidor principal y eventos en tiempo real
│   │   ├── ingesta.js              # Procesador y consumidor de tramas con inyección de dependencias
│   │   ├── Metricas.js             # Cálculo de latencia, throughput y memoria
│   │   ├── validacion.js           # Validación de tramas entrantes
│   │   ├── busqueda/               # AA2: busquedaSecuencial, busquedaBinaria, almacenamientoOrdenado y benchmarkBusqueda
│   │   ├── escenarios/             # Pila y GestorEscenarios (Deshacer / Rehacer rutas)
│   │   ├── flota/                  # SeguimientoFlota (ubicación y tiempos por tramo)
│   │   ├── heap/                   # AA3: Heap, ColaPrioridad, benchmarkHeap y análisis Big-O
│   │   ├── ordenamiento/           # AA1: MergeSort, QuickSort, generador, benchmark y análisis Big-O
│   │   └── rutas/                  # Grafo, MonticuloMin, AcumuladorTramos, EvaluadorRutas y emisiones
│   └── test/                       # Suites de pruebas unitarias (node:test)
├── shared/                         # Código compartido: ListaDoble, red vial de Loja y geodesia
├── simulator/                      # Simulador de flota vehicular sobre la red vial
├── src/ordenamiento/               # Comparadores multicriterio y demostración AA1 (demo.js)
├── package.json                    # Configuración de workspaces y scripts globales
├── resultados.csv                  # Resultados experimentales AA1 (Ordenación)
├── resultados_busqueda.csv         # Resultados experimentales AA2 (Búsqueda)
└── resultados_heap.csv             # Resultados experimentales AA3 (Heap / Cola de prioridad)
```
**Limitaciones actuales**
- La red vial es una cuadrícula de prueba del centro de Loja (shared/redLoja.js), diseñada para sustituirse por la red real de OpenStreetMap.
- Los factores de consumo de combustible son valores provisionales (server/src/config.js) hasta incorporar los parámetros oficiales del Consorcio.
- Dijkstra optimiza el tiempo de recorrido; una ruta más rápida puede implicar mayor distancia y mayores emisiones de $\text{CO}_2$.
- El historial de escenarios reside en memoria y se reinicia al detener el servidor.










