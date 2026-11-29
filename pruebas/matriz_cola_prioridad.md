# Casos de prueba de la cola de prioridad (AA3-U2)

**Proyecto:** Simulación con Telemetría Vehicular del SITU
**Módulo:** `ColaPrioridad` sobre `Heap`
**Responsable:** Dario Chillogallo

| ID | Módulo | Descripción | Entrada | Salida esperada | Tipo (normal/borde/error) | Comando | Resultado |
|---|---|---|---|---|---|---|---|
| CP-HEAP-01 | ColaPrioridad | Cola vacía y Top-k vacío | Cola sin elementos; k = 5 | Vacía, siguiente/extraer `undefined`, Top-k `[]` | Borde | `npm test --workspace server` | Aprobado |
| CP-HEAP-02 | ColaPrioridad | Priorizar mayor retraso | Retrasos 4, 18 y 9 minutos | Extrae primero unidad 25, luego 7 y 10 | Normal | `npm test --workspace server` | Aprobado |
| CP-HEAP-03 | ColaPrioridad | Desempatar por alerta y antigüedad | Retraso 10; alertas 1/3/3; ts 2000/3000/1500 | Extrae unidades 3, 2 y 1 | Borde | `npm test --workspace server` | Aprobado |
| CP-HEAP-04 | ColaPrioridad | Ingestar datos desde BufferCircular | Unidades 101 (30 km/h), 102 (0), 103 (65) | Encola 3; extrae 102, 103 y 101 | Normal | `npm test --workspace server` | Aprobado |
| CP-HEAP-05 | ColaPrioridad | Validar entradas inválidas | Registro `null`; k = -1 | `TypeError` y `RangeError` | Error | `npm test --workspace server` | Aprobado |
