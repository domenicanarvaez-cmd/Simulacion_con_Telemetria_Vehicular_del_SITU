# Resultados RUT-9: Dijkstra frente a OSRM

## 1. Tiempo de Dijkstra según el tamaño del grafo

| Grafo | Nodos (V) | Tramos (E) | Tiempo medio (ms) |
|---|---|---|---|
| Cuadrícula 10 × 10 | 100 | 360 | 0,171 |
| Cuadrícula 30 × 30 | 900 | 3480 | 0,826 |
| Cuadrícula 100 × 100 | 10000 | 39600 | 8,872 |
| Cuadrícula 300 × 300 | 90000 | 358800 | 140,403 |
| Red real del SITU (L2 ida completa) | 1174 | 1534 | 0,132 |

## 2. Dijkstra (red propia) frente a OSRM para las mismas paradas

| Trayecto | Desde → hasta | Dijkstra (m) | OSRM (m) | Diferencia | Dijkstra (ms) | OSRM (ms) |
|---|---|---|---|---|---|---|
| L2_Ida | P-23 → P-13 | 2382 | 2362 | 0,8 % | 0,105 | 1513 |
| L2_Ida | P-23 → P-85 | 8361 | 8750 | -4,5 % | 0,707 | 216 |
| L2_Retorno | P-27 → P-14 | 2460 | 3364 | -26,9 % | 0,039 | 217 |
| L2_Retorno | P-27 → P-86 | 8185 | 8889 | -7,9 % | 0,275 | 225 |
| L7_Ida | P-75 → P-56 | 4740 | 4756 | -0,3 % | 0,108 | 201 |
| L7_Ida | P-75 → P-17 | 10830 | 9443 | 14,7 % | 0,506 | 204 |
| L7_Retorno | P-09 → P-82 | 10346 | 4298 | 140,7 % | 0,538 | 238 |
| L7_Retorno | P-09 → P-89 | 11576 | 3213 | 260,3 % | 0,430 | 222 |
| L10_Ida | P-01 → P-39 | 2506 | 2507 | -0,0 % | 0,171 | 200 |
| L10_Ida | P-01 → P-84 | 13492 | 16309 | -17,3 % | 0,599 | 229 |
| L10_Retorno | P-84 → P-40 | 12721 | 11149 | 14,1 % | 0,265 | 215 |
| L10_Retorno | P-84 → P-28 | 13982 | 16891 | -17,2 % | 0,349 | 218 |

Tiempo promedio: Dijkstra 0,341 ms · OSRM 325 ms (incluye la ida y vuelta por internet).
Fecha de la medición: 13/12/2026, 4:37:41 p. m. · Node v24.21.0
