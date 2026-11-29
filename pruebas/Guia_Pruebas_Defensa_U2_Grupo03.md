<div align="center">
<h1>GUÍA DE PRUEBAS PARA LA DEFENSA AA3-U2</h1>
<p><strong>Universidad Nacional de Loja (UNL) - Carrera de Computación</strong><br>
Proyecto: Simulación con Telemetría Vehicular del SITU<br>
Grupo: 03 | Issue: AA3-U2 #14 | Responsable: Galo Benítez</p>
</div>

## 1. Objetivo

Organizar los casos de prueba de los módulos de ordenación, búsqueda y montículo mínimo (Heap) para utilizarlos durante la defensa del proyecto.

La guía contiene 15 casos: cinco de ordenación, cinco de búsqueda y cinco de Heap. Cada módulo incluye al menos dos casos de borde.

## 2. Cómo ejecutar las pruebas

Desde la carpeta principal del proyecto, ejecutar:

```bash
node pruebas/defensa.js
```

El programa muestra cada caso con `✔` cuando pasa y `✘` cuando falla. Al final presenta el total de pruebas aprobadas y fallidas.

## 3. Resumen de resultados

| Módulo | Casos | Casos de borde | Aprobados | Fallidos |
|---|---:|---:|---:|---:|
| Ordenación | 5 | 2 | 5 | 0 |
| Búsqueda | 5 | 2 | 5 | 0 |
| Heap | 5 | 2 | 5 | 0 |
| **Total** | **15** | **6** | **15** | **0** |

La ejecución realizada de `node pruebas/defensa.js` terminó con 15 casos aprobados y 0 fallidos.

## 4. Matriz de pruebas

### 4.1 Ordenación

| ID | Módulo | Descripción | Entrada | Salida esperada | Tipo | Comando | Resultado |
|---|---|---|---|---|---|---|---|
| ORD-01 | MergeSort | Ordena un arreglo desordenado | `[5, 2, 8, 1]` | `[1, 2, 5, 8]` | Normal | `node pruebas/defensa.js` | Aprobado |
| ORD-02 | QuickSort | Ordena un arreglo desordenado | `[4, 1, 3, 2]` | `[1, 2, 3, 4]` | Normal | `node pruebas/defensa.js` | Aprobado |
| ORD-03 | MergeSort | Procesa un arreglo vacío | `[]` | `[]` | Borde | `node pruebas/defensa.js` | Aprobado |
| ORD-04 | QuickSort | Procesa un arreglo de un elemento | `[7]` | `[7]` | Borde | `node pruebas/defensa.js` | Aprobado |
| ORD-05 | MergeSort | Ordena valores repetidos | `[3, 1, 3, 2, 1]` | `[1, 1, 2, 3, 3]` | Normal | `node pruebas/defensa.js` | Aprobado |

### 4.2 Búsqueda

| ID | Módulo | Descripción | Entrada | Salida esperada | Tipo | Comando | Resultado |
|---|---|---|---|---|---|---|---|
| BUS-01 | Secuencial | Encuentra un elemento | `[10, 20, 30, 40, 50]`; clave `30` | índice `2`; comparaciones `3` | Normal | `node pruebas/defensa.js` | Aprobado |
| BUS-02 | Binaria | Encuentra el elemento central | `[10, 20, 30, 40, 50]`; clave `30` | índice `2`; comparaciones `1` | Normal | `node pruebas/defensa.js` | Aprobado |
| BUS-03 | Secuencial | Busca en un arreglo vacío | `[]`; clave `10` | índice `-1`; comparaciones `0` | Borde | `node pruebas/defensa.js` | Aprobado |
| BUS-04 | Binaria | No encuentra una clave inexistente | `[10, 20, 30, 40, 50]`; clave `99` | índice `-1`; comparaciones `3` | Borde | `node pruebas/defensa.js` | Aprobado |
| BUS-05 | Binaria | Busca una propiedad de objeto | `[{id: 10}, {id: 20}, {id: 30}]`; clave `20`; campo `id` | índice `1`; comparaciones `1` | Normal | `node pruebas/defensa.js` | Aprobado |

### 4.3 Heap

| ID | Módulo | Descripción | Entrada | Salida esperada | Tipo | Comando | Resultado |
|---|---|---|---|---|---|---|---|
| HEAP-01 | MonticuloMin | Extrae elementos en orden de menor costo | Pares (valor, costo): `(1,5), (2,1), (3,9), (4,3), (5,7)` | Valores extraídos: `[2, 4, 1, 5, 3]` | Normal | `node pruebas/defensa.js` | Aprobado |
| HEAP-02 | MonticuloMin | Consulta el mínimo sin extraerlo | `A:7`, `B:2`, `C:5` | Mínimo `B`, costo `2`; tamaño `3` | Normal | `node pruebas/defensa.js` | Aprobado |
| HEAP-03 | MonticuloMin | Extrae el mínimo de un montículo vacío | Montículo vacío | `null` | Borde | `node pruebas/defensa.js` | Aprobado |
| HEAP-04 | MonticuloMin | Consulta el mínimo de un montículo vacío | Montículo vacío | `null` | Borde | `node pruebas/defensa.js` | Aprobado |
| HEAP-05 | MonticuloMin | Conserva elementos con costos repetidos | `A:2`, `B:2`, `C:1` | Costos extraídos `[1, 2, 2]`; se conservan A, B y C | Normal | `node pruebas/defensa.js` | Aprobado |

## 5. Observaciones

- Los casos de ordenación se seleccionaron de las pruebas existentes de MergeSort y QuickSort.
- Los casos de búsqueda se seleccionaron de las pruebas existentes de búsqueda secuencial y binaria.
- El archivo original `server/test/MonticuloMin.test.js` contiene tres pruebas. Para completar los cinco casos solicitados, `pruebas/defensa.js` incluye dos verificaciones adicionales: consultar el mínimo sin extraerlo y conservar elementos con costos repetidos.
- La matriz corresponde a los 15 casos incluidos en `pruebas/defensa.js`. Si el equipo entrega otros casos antes de la defensa, deben agregarse también al ejecutor.

## 6. Archivos relacionados

- `pruebas/defensa.js`: ejecuta los 15 casos de esta guía.
- `server/test/MergeSort.test.js` y `server/test/QuickSort.test.js`: pruebas existentes de ordenación.
- `server/test/busquedaSecuencial.test.js` y `server/test/busquedaBinaria.test.js`: pruebas existentes de búsqueda.
- `server/test/MonticuloMin.test.js`: pruebas existentes de Heap.
