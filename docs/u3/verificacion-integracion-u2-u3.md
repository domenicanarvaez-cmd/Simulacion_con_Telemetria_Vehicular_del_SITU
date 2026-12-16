
# Verificación de integración de estructuras U2-U3

**Proyecto:** Simulación con Telemetría Vehicular del SITU
**Actividad:** AA1-U3 - Arquitectura de clases jerárquica
**Responsabilidad:** Issue #104 - Verificar que la arquitectura U3 no rompe ordenación y búsqueda.
**Rama:** `feature/arboles-u3`

## 1. Objetivo

Verificar que la incorporación de las estructuras arbóreas de la Unidad 3 no afecte el funcionamiento de los módulos de ordenación, búsqueda, almacenamiento y gestión de prioridades desarrollados en la Unidad 2.

La revisión contempla las clases existentes, sus responsabilidades, las relaciones representadas en el diagrama de clases y la ejecución de las pruebas automatizadas.

## 2. Revisión de los módulos

| Módulo o clase | Función | Relación con U3 | Estado |
|---|---|---|---|
| BufferCircular | Almacenar temporalmente las tramas de telemetría. | Proporciona datos al proceso de ingesta. | Conservado |
| MergeSort | Ordenar registros utilizando un comparador. | Puede preparar datos ordenados para construir índices. | Conservado |
| QuickSort | Ordenar arreglos mediante partición de tres vías. | Mantiene su función como algoritmo de ordenamiento. | Conservado |
| Comparadores | Definir criterios de comparación, como velocidad y ruta con timestamp. | Pueden utilizarse como criterios de ordenamiento e indexación. | Conservados |
| Búsqueda binaria | Localizar elementos en arreglos ordenados. | Puede utilizarse para comparar resultados de búsqueda con índices arbóreos. | Conservada |
| Búsqueda secuencial | Localizar elementos recorriendo un arreglo. | Permanece como alternativa de búsqueda. | Conservada |
| Heap | Administrar elementos según su prioridad. | Coexiste con las estructuras arbóreas porque resuelve una necesidad diferente. | Conservado |
| ArbolBinarioBusqueda | Insertar, buscar, consultar rangos y recorrer registros por clave. | Incorpora las operaciones de búsqueda mediante un BST. | Implementado |
| IndiceTelemetria | Indexar y consultar tramas por intervalos de tiempo. | El diagrama propone su relación con ArbolAVL. | Pendiente de implementación localizada |

## 3. Conservación de los módulos de U2

Durante la revisión se comprobó que los módulos anteriores mantienen sus archivos y funcionalidades.

El BufferCircular conserva su almacenamiento mediante arreglos tipados y sus operaciones de lectura y escritura en tiempo constante.

MergeSort continúa generando un nuevo arreglo ordenado, mientras que QuickSort conserva el ordenamiento mediante partición de tres vías.

La búsqueda secuencial sigue recorriendo los registros uno por uno, mientras que la búsqueda binaria necesita que los datos estén previamente ordenados.

Los comparadores existentes mantienen sus criterios para comparar registros de telemetría.

No fue necesario modificar estos algoritmos para incorporar las pruebas del árbol binario de búsqueda.

## 4. Justificación de la conservación del Heap

El Heap y los árboles binarios de búsqueda cumplen funciones diferentes dentro del proyecto.

El Heap permite obtener rápidamente el elemento de mayor prioridad. En el SITU se utiliza mediante ColaPrioridad para administrar registros según su retraso, nivel de alerta y antigüedad de la trama.

Por otra parte, el árbol binario de búsqueda permite localizar registros mediante claves, actualizar datos asociados, consultar rangos y obtener los elementos ordenados mediante un recorrido inorden.

Por esta razón, no es conveniente reemplazar el Heap por el árbol. Ambas estructuras pueden coexistir porque atienden necesidades distintas:

- Heap: gestión y extracción de elementos prioritarios.
- Árbol binario de búsqueda: búsqueda por clave y consulta de rangos.

La implementación existente de ColaPrioridad también conserva su conexión con BufferCircular.

## 5. Pruebas automatizadas

Se creó el archivo:

`server/test/arbolBinarioBusqueda.test.js`

Las ocho pruebas incorporadas verifican:

1. Inserción y búsqueda de nodos.
2. Resultado cuando una clave no existe.
3. Actualización de datos con claves repetidas.
4. Consulta de rangos incluyendo sus extremos.
5. Recorrido inorden.
6. Cálculo de la altura del árbol.
7. Convivencia del árbol con MergeSort y búsqueda binaria.
8. Conservación del funcionamiento de QuickSort.

### 5.1 Resultados obtenidos

| Ejecución | Pruebas aprobadas | Pruebas fallidas |
|---|---:|---:|
| Pruebas iniciales | 179 | 0 |
| Pruebas específicas del BST | 8 | 0 |
| Ejecución general posterior | 187 | 0 |

Comando utilizado:

`npm test`

**Resultado:** 187 pruebas aprobadas y 0 fallidas.

También se ejecutó individualmente:

`node --test server/test/arbolBinarioBusqueda.test.js`

**Resultado:** 8 pruebas aprobadas y 0 fallidas.

## 6. Observaciones sobre la arquitectura

La revisión del código permitió identificar que el diagrama de clases representa una arquitectura más amplia que la implementación actualmente localizada.

Se encontró implementada la clase ArbolBinarioBusqueda junto con NodoBST.

Sin embargo, no se localizaron implementaciones de ArbolAVL, NodoAVL, IndiceTelemetria, ArbolGeneral, ArbolRedSITU ni Recorridos.

Tampoco se encontraron referencias de uso de IndiceTelemetria dentro de los archivos revisados.

Por lo tanto, las relaciones de estas clases deben considerarse parte del diseño arquitectónico propuesto y no funcionalidades cuya integración en ejecución haya sido comprobada.

Las pruebas realizadas verifican el BST existente y su convivencia con los algoritmos de ordenamiento y búsqueda. No representan todavía una integración completa de todas las clases propuestas en el diagrama.

## 7. Conclusión

Los resultados obtenidos permiten comprobar que la incorporación de las pruebas del árbol binario de búsqueda no afectó el funcionamiento de los módulos existentes de la Unidad 2.

La ejecución general pasó de 179 a 187 pruebas aprobadas, sin registrar fallos.

Se conservaron las implementaciones de BufferCircular, MergeSort, QuickSort, los comparadores, las búsquedas secuencial y binaria y Heap.

Finalmente, se concluye que Heap debe mantenerse porque su función de gestión de prioridades es diferente de las operaciones de búsqueda por clave y rango que proporciona el árbol binario de búsqueda.
