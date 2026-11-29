# MATRIZ DE PRUEBAS PARA LA DEFENSA AA3-U2

**Proyecto:** Simulación con Telemetría Vehicular del SITU
**Grupo:** 03
**Responsable:** Galo Benítez

## 1. Pruebas de ordenación

| ID | Módulo | Descripción | Entrada | Salida esperada | Tipo | Comando | Resultado |
|---|---|---|---|---|---|---|---|
| ORD-01 | MergeSort | Ordenar arreglo desordenado | [5,2,8,1] | [1,2,5,8] | Normal | node pruebas/defensa.js | Aprobado |
| ORD-02 | QuickSort | Ordenar arreglo desordenado | [4,1,3,2] | [1,2,3,4] | Normal | node pruebas/defensa.js | Aprobado |
| ORD-03 | MergeSort | Procesar arreglo vacío | [] | [] | Borde | node pruebas/defensa.js | Aprobado |
| ORD-04 | QuickSort | Procesar un solo elemento | [7] | [7] | Borde | node pruebas/defensa.js | Aprobado |
| ORD-05 | MergeSort | Ordenar valores repetidos | [3,1,3,2,1] | [1,1,2,3,3] | Normal | node pruebas/defensa.js | Aprobado |

## 2. Pruebas de búsqueda

| ID | Módulo | Descripción | Entrada | Salida esperada | Tipo | Comando | Resultado |
|---|---|---|---|---|---|---|---|
| BUS-01 | Secuencial | Encontrar elemento | [10,20,30,40,50], clave 30 | indice: 2, comparaciones: 3 | Normal | node pruebas/defensa.js | Aprobado |
| BUS-02 | Binaria | Encontrar elemento central | [10,20,30,40,50], clave 30 | indice: 2, comparaciones: 1 | Normal | node pruebas/defensa.js | Aprobado |
| BUS-03 | Secuencial | Buscar en arreglo vacío | [], clave 10 | indice: -1, comparaciones: 0 | Borde | node pruebas/defensa.js | Aprobado |
| BUS-04 | Binaria | Buscar clave inexistente | [10,20,30,40,50], clave 99 | indice: -1, comparaciones: 3 | Borde | node pruebas/defensa.js | Aprobado |
| BUS-05 | Binaria | Buscar propiedad de objeto | [{id:10},{id:20},{id:30}], clave 20 | indice: 1, comparaciones: 1 | Normal | node pruebas/defensa.js | Aprobado |

## 3. Pruebas de Heap

| ID | Módulo | Descripción | Entrada | Salida esperada | Tipo | Comando | Resultado |
|---|---|---|---|---|---|---|---|
| HEAP-01 | MonticuloMin | Extraer elementos por menor costo | Costos 5,1,9,3,7 | Valores [2,4,1,5,3] | Normal | node pruebas/defensa.js | Aprobado |
| HEAP-02 | MonticuloMin | Consultar mínimo sin extraer | A:7, B:2, C:5 | B con costo 2 y tamaño 3 | Normal | node pruebas/defensa.js | Aprobado |
| HEAP-03 | MonticuloMin | Extraer de un Heap vacío | Heap vacío | null | Borde | node pruebas/defensa.js | Aprobado |
| HEAP-04 | MonticuloMin | Consultar mínimo de Heap vacío | Heap vacío | null | Borde | node pruebas/defensa.js | Aprobado |
| HEAP-05 | MonticuloMin | Procesar costos repetidos | A:2, B:2, C:1 | Costos [1,2,2], sin perder elementos | Normal | node pruebas/defensa.js | Aprobado |

## 4. Resumen general

| Módulo | Casos ejecutados | Aprobados | Fallidos |
|---|---:|---:|---:|
| Ordenación | 5 | 5 | 0 |
| Búsqueda | 5 | 5 | 0 |
| Heap | 5 | 5 | 0 |
| **Total** | **15** | **15** | **0** |

**Comando general de ejecución:**

`node pruebas/defensa.js`

**Resultado general:** Todas las pruebas fueron aprobadas.