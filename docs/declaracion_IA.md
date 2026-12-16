# Declaración de uso de IA

**Proyecto:** Simulación con Telemetría Vehicular del SITU
**Componente:** Algoritmo de ordenamiento Merge Sort (`server/src/ordenamiento/MergeSort.js`)
**Herramienta utilizada:** Claude (Anthropic)

## Alcance del uso

La implementación de `mergeSort` fue escrita por mí. Usé la IA como apoyo para tres tareas: revisar mi función, generar el archivo de pruebas y redactar la explicación de complejidad. También la usé para diagnosticar un error de importación en las pruebas. Revisé y probé todo lo generado antes de incluirlo en el proyecto.

## Prompts utilizados

### 1. Revisión de la función

**Prompt:**

> esta es mi funcion revisala:
>
> *(se adjuntó el código de `mergeSort` y su función auxiliar `mezclar`)*

**Uso del resultado:** revisión de mi implementación. El código del algoritmo es de mi autoría.

### 2. Generación de pruebas

**Prompt:**

> crea el archivo test para probar mi funcion

**Uso del resultado:** se generó `server/test/MergeSort.test.js` con pruebas para casos límite, el contrato de la función (no modifica el original, devuelve un arreglo nuevo), el comparador externo, la estabilidad y arreglos aleatorios y grandes.

### 3. Explicación de complejidad

**Prompt:**

> Redactar el párrafo de Big-O: O(n log n) tiempo, O(n) memoria en un archivo.md

**Uso del resultado:** párrafo de análisis de complejidad (tiempo O(n log n), memoria O(n)) en un archivo `.md`.

### 4. Corrección de un error en las pruebas

**Prompt:**

> *(se adjuntó el proyecto en `.zip` y el error `ERR_MODULE_NOT_FOUND` de `node --test server/test/MergeSort.test.js`)* arregla el error

**Uso del resultado:** la IA identificó que los archivos `mergeSort.js` y `MergeSort.test.js` estaban intercambiados y que la diferencia de mayúsculas en el nombre del archivo rompía la importación en Linux. Con su ayuda recuperé la implementación desde git y reubiqué la suite de pruebas.

## Responsabilidad

Soy responsable del contenido final entregado. Entiendo el funcionamiento del algoritmo y verifiqué que las pruebas pasan.
---

## Apoyo de IA en el desarrollo del Benchmark

**Componente:** Benchmark de algoritmos de ordenamiento (`server/src/ordenamiento/benchmark.js`).

**Herramienta utilizada:** ChatGPT (OpenAI).

### Alcance del uso

Utilicé ChatGPT como apoyo para organizar el desarrollo de mi actividad, resolver dudas sobre Git y GitHub y comprender cómo realizar la comparación entre MergeSort y QuickSort. También me ayudó a estructurar el benchmark y entender las mediciones de tiempo y memoria. Después ejecuté el programa, revisé el archivo CSV y comprobé los resultados obtenidos.

### Responsabilidad

Soy responsable del trabajo realizado en mi actividad. Revisé el funcionamiento del benchmark, ejecuté las mediciones y comprobé que las pruebas del proyecto finalizaran correctamente. También revisé los resultados para comprender las diferencias entre ambos algoritmos.

---

## AA1-U2 #4 – Comparadores multicriterio y demo

**Herramienta:** Claude (Anthropic)

| Prompt | Para qué lo usé |Cómo validé el código|
|---|---|---|
|Cómo desarrollar comparadores por un criterio y multicriterio utilizando datos de telemetría vehicular, como ruta, velocidad y timestamp|Adapté los comparadores a los campos reales del dataset, realicé pruebas de ordenamiento y mostré los primeros 10 registros antes y después de ordenar|Ejecuté `demo.js` con el MergeSort y el QuickSort reales del equipo y revisé en consola que, después de ordenar, las filas quedan agrupadas por `rutaId` y con `ts` ascendente dentro de cada ruta. En la revisión se detectó que `porVelocidad` devolvía `undefined` por tener llaves sin `return`. Lo corregí y lo probé con un arreglo desordenado (30, 10, 20), que ahora sale ordenado como 10, 20, 30.|
**Proyecto:** Simulación con Telemetría Vehicular del SITU  
**Componente:** Algoritmo de ordenamiento QuickSort (`server/src/ordenamiento/QuickSort.js`)  
**Herramienta utilizada:** Gemini (Google)

## Alcance del uso

Usé la IA como apoyo para comprender el flujo de trabajo colaborativo en GitHub (Issues, ramas y Pull Requests), estructurar la implementación de `quickSort` con selección de pivote por mediana de tres, generar la suite de pruebas unitarias, redactar el análisis de complejidad Big-O y diagnosticar un error al intentar ejecutar las pruebas con Jest en lugar del corredor nativo de Node.js. Revisé, adapté y probé todo el código antes de incluirlo en el repositorio.

### 1. Comprensión del flujo de GitHub y estructura del módulo
**Prompt: 

> Tu tarea es explicarme que como funciona la asignación de tareas, ISSUES, PULL REQUEST en GitHub. (Se adjuntó la captura de pantalla de la actividad asignada a mi persona)

**Uso del resultado:** Orientación sobre la creación de una rama independiente para el Issue `#3`, ubicación del módulo dentro de `server/src/ordenamiento/` y definición del esqueleto inicial con comentarios JSDoc.

### 2. Implementación de QuickSort con mediana de tres
**Prompt:**
> Explicame la lógica general para crear un `QuickSort.js` sin usar `.sort()`, con función comparadora, partición (Lomuto o Hoare) y selección de pivote por mediana de tres. 

**Uso del resultado:** Se implementó `server/src/ordenamiento/QuickSort.js` con partición de Lomuto y selección de pivote mediante mediana de tres para evitar la degradación cuadrática en arreglos ordenados o invertidos, usando como base las ideas dadas por la IA

### 3. Generación de pruebas unitarias y análisis de complejidad Big-O
**Prompt:**
> Dime los elementos necesarios que debe tener las pruebas unitarias para casos borde (vacío, repetidos, ya ordenado, múltiples criterios) y la redacción del análisis de complejidad Big-O en un archivo `.md`.

**Uso del resultado:** Se crearon `server/test/QuickSort.test.js` utilizando el módulo nativo `node:test` y `server/src/ordenamiento/QuickSort-BigO.md` detallando la complejidad temporal promedio $\Theta(n \log n)$, peor caso $O(n^2)$ y complejidad espacial $O(\log n)$.

## Responsabilidad

Soy responsable del contenido final entregado. Entiendo el funcionamiento del algoritmo QuickSort, su partición, la estrategia de mediana de tres y verifiqué que todas las pruebas unitarias pasan correctamente.

---

## Uso de ChatGPT en la actividad de Benchmark

**Herramienta utilizada:** ChatGPT (OpenAI)

**Componente:** Benchmark de tiempos y memoria
(`server/src/ordenamiento/benchmark.js`).

### Prompts utilizados

#### 1. Orientación inicial sobre la actividad

**Prompt:**

> hoy tengo que hacer una nueva actividad de mi grupo de trabajo y me asignaron esta al git hub, no se donde estaria el archivo y atambien no seria mejor si lo trabajo directamente en git hub? o no es recomendable?

**Material de contexto:** Se adjuntó una captura del Issue #5 de GitHub con las instrucciones de la actividad.

**Uso del resultado:** Se utilizó ChatGPT para comprender las instrucciones, identificar dónde trabajar dentro del repositorio y decidir cómo organizar el trabajo mediante Git y GitHub.

#### 2. Revisión de ramas y avances del equipo

**Prompt:**

> en branch solo me sale main deful, listo creo que ya hicieron su parte pero no estoy seguro como puedo revisar

**Uso del resultado:** Se utilizó ChatGPT para consultar cómo revisar las ramas del repositorio, comprobar el estado de los Pull Requests y verificar los avances de los compañeros.

#### 3. Fusión de ramas en GitHub (prompt reconstruido)

**Prompt:**

> ¿Cómo puedo fusionar mi rama de trabajo `feat/benchmark-ordenamiento` con la rama `feature/modulo-ordenamiento` en GitHub, evitando conflictos y asegurándome de integrar correctamente los cambios?

**Uso del resultado:** Se utilizó ChatGPT para recibir orientación sobre el proceso de integración de ramas y la resolución de posibles conflictos en GitHub.

**Nota:** El tercer prompt fue reconstruido a partir de la actividad realizada; no corresponde a una transcripción literal del mensaje original.

---

## AA1-U2 #6 – Integración y revisión (Domenica Narvaez)

**Herramienta:** Claude (Anthropic)

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| "Ayúdame a repartir esta tarea en GitHub Projects para 5 integrantes" | Organizar los issues, ramas, fechas y el tablero AA_U2 | Creé los issues #2 a #6 y asigné un responsable a cada uno |
| "Revisa el repositorio y dime qué falta" | Revisar el código integrado del equipo | Se detectaron 3 problemas (QuickSort sin unir, `porVelocidad` sin `return`, desbordamiento de pila con datos repetidos); pedí las correcciones y verifiqué cada una |
| "Dime cómo unir las ramas y resolver los conflictos" | Integrar las ramas en `feature/modulo-ordenamiento` | Resolví los conflictos de `QuickSort.js` y `declaracion_IA.md` y comprobé que no quedaran marcas de conflicto |

**Validación final:** en la rama de integración ejecuté `npm test` (59 pruebas aprobadas, 0 fallidas), la demo con MergeSort y QuickSort, y el benchmark con `--expose-gc`. Verifiqué que el módulo no usa `.sort()`.

---

## AA2-U2 – Búsqueda secuencial (Jahir Campoverde)

**Herramienta:** Claude (Anthropic)

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| Compartí el issue y consulté cómo realizar la búsqueda secuencial | Entender cómo implementar la función y realizar las pruebas solicitadas | Ejecuté las pruebas con `npm test` (formato node:test, 6 pruebas en `server/test/busquedaSecuencial.test.js`) y comprobé los cuatro casos |
| Consulté cómo relacionar la búsqueda secuencial con la sostenibilidad | Tener una idea de cómo explicar el consumo de recursos y buscar referencias | Verifiqué los autores y el DOI de las referencias en IEEE Xplore y leí los resúmenes |
| Pregunté cómo subir mis cambios a GitHub | Recordar los pasos para trabajar con ramas, commits y Pull Requests | Ejecuté los comandos en mi terminal y revisé el PR en GitHub |
| Consulté cómo corregir las observaciones de la revisión (PR #68) sobre mi parte | Mover el código a `server/src/busqueda/`, agregar comentarios JSDoc y pasar las pruebas al formato node:test | Verifiqué que `busquedaSecuencial.js` quedó en la carpeta correcta, leí los comentarios y ejecuté `npm test`: pasan las 65 pruebas, incluidas las 6 de búsqueda secuencial |

---

**Proyecto:** Simulación con Telemetría Vehicular del SITU
**Actividad:** AA3-U2 – Heaps, Code Freeze e Informe Consolidado (issue #15)
**Herramienta:** Claude (Anthropic)
**Responsable:** Jahir Campoverde

## Registro de prompts

| N.º | Fecha | Prompt | Uso del resultado | Verificación |
|---|---|---|---|---|
| 1 | nov-2026 | Consulté cómo organizar las cinco tareas del issue #15 y qué debía incluir cada una. | Me ayudó a tener una idea de cómo organizar los documentos. | Revisé las indicaciones del issue para cumplir con lo solicitado. |
| 2 | nov-2026 | Compartí las carpetas del proyecto para organizar el diagrama de acuerdo con nuestros archivos. | Utilicé la información para mejorar el diagrama y su explicación. | Revisé que los nombres fueran los mismos que usamos en el proyecto. |
| 3 | nov-2026 | Compartí los resultados de `benchmark.js` y pedí ayuda para hacer la tabla y explicar los datos. | Organicé los resultados en una tabla para el informe. | Comprobé que los valores fueran iguales a los obtenidos en las pruebas. |
| 4 | nov-2026 | Compartí el código de búsqueda secuencial y consulté cómo medirlo y presentar sus resultados. | Utilicé la ayuda para preparar la medición y la tabla de AA2. | Ejecuté las pruebas y revisé los resultados. |
| 5 | nov-2026 | Compartí los archivos del heap de mi compañero y pedí ayuda para organizar los resultados de AA3. | Utilicé la información para preparar la tabla y su explicación. | Revisé los datos junto con el trabajo de mi compañero. |
| 6 | nov-2026 | Consulté cómo colocar las referencias bibliográficas en formato IEEE. | Utilicé la guía para organizar las referencias del informe. | Revisé las fuentes y dejé las que realmente consultamos. |

## Declaración

Utilicé la IA como apoyo para organizar algunas partes del trabajo y mejorar la redacción del informe. Los resultados de las pruebas fueron obtenidos por el equipo y revisados antes de ser incluidos. La información final fue adaptada de acuerdo con nuestro proyecto y lo que realizamos durante la actividad.

**Responsabilidad:** Revisé, adapté y comprobé el trabajo realizado. Soy responsable del código y del contenido que entrego.


---

## AA2-U2 – Almacén ordenado, índice y búsquedas sobre archivo (secuencial y binaria) J

**Responsable:** @Danilrox Jose Maldonado
**Herramienta:** Claude (Anthropic)
**Componente:** `server/src/busqueda/` (`generarDesordenados.js`, `almacenamientoOrdenado.js`, `busquedaSecuencial.js`, `busquedaBinaria.js`), `server/src/ordenamiento/generador.js` y las pruebas `server/test/AlmacenOrdenado.test.js`, `server/test/busquedaArchivo.test.js` y `server/test/busquedaBinaria.test.js`.
**Tareas del issue cubiertas:** guardar los registros ordenados en `datos.jsonl`, construir el índice clave → posición (offset), búsqueda secuencial sobre el archivo, búsqueda binaria sobre el índice leyendo solo el registro con `readSync`, y devolver `{ registro, comparaciones }` en ambos casos.

### Alcance del uso

Usé la IA para entender el enunciado y el proyecto, planificar la tarea y escribir el código de mi parte: el generador de registros con `unidadId` desordenados (mezcla Fisher-Yates con semilla), la función `guardarOrdenados` (ordena con el `mergeSort` del equipo, escribe el JSONL y devuelve el índice), y la adaptación de las dos búsquedas para que trabajen sobre el archivo. El `mergeSort`, el generador original (`crearGenerador`, `generarRegistros`), la función `busquedaSecuencial` sobre arreglos y la función `busquedaBinaria` sobre arreglos ya eran del equipo (la binaria es de un compañero); solo las adapté para leer el archivo. También moví el generador a `generador.js` para reutilizarlo sin ejecutar el benchmark.

**Corrección a la versión anterior de esta declaración:** el módulo se llama `almacenamientoOrdenado.js` (no `AlmacenOrdenado.js`). Además, en esa versión indiqué que `AlmacenOrdenado.test.js` ya tenía 5 pruebas que pasaban, pero en mi copia del proyecto ese archivo estaba vacío. Las 5 pruebas las generó Claude después, en la conversación descrita abajo, y ya pasan.

### Prompts utilizados

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| "la tarea me pide guardar los registros ordenados, pero no se a que registros se refiere" *(se adjuntó la captura del issue y el `.zip` del proyecto)* | Entender qué son los registros: las tramas de telemetría `{ unidadId, lat, lng, velocidad, ts }` | Lo contrasté con `docs/contrato.md` y con `benchmark.js` |
| "en que se basa merge para ordenarlos>" y "si esta usando el metodo MergeSort que creamos??" | Entender cómo ordena Merge Sort (dividir, conquistar y combinar, más el comparador) y confirmar que el proyecto usa nuestro `mergeSort` y no `.sort()` | Revisé `MergeSort.js` y los `import` de `benchmark.js` y `demo.js` |
| "ahora dame el plan que debo hacer para realizar mi tarea asignada" | Obtener el plan paso a paso de la tarea | Lo comparé con las casillas del issue |
| "que es la clave del indice" | Entender qué es la clave del índice y por qué se eligió `unidadId` (única y es el mismo criterio de orden) | Lo comprobé con el índice generado, que queda ordenado por `unidadId` |
| "ya exporte esas 2 funciones, que hago" | Resolver cómo reutilizar `crearGenerador` y `generarRegistros`. La IA advirtió que importar `benchmark.js` ejecuta el benchmark completo y sobrescribe `resultados.csv` | Moví las funciones a `generador.js` e importé desde ahí |
| "que es fs" | Entender el módulo `fs` de Node (`writeFileSync`, `openSync`, `readSync`, `closeSync`) | Lo apliqué en `guardarOrdenados` y en las pruebas |
| "tengo esto:" *(se pegó el código de `generarDesordenados.js`)* | Confirmar el archivo y continuar con los pasos de guardar y construir el índice. La IA generó el módulo del almacén ordenado | Se probó con 1 000 registros: cada `offset` del índice, leído con `readSync`, devuelve el registro con la misma clave |
| "la busqueda binaria y secuencial deben hacerla mis otros 2 companeros" | Acotar mi parte, en ese momento, a las dos primeras tareas del issue. La IA generó el contrato de entrega (formato de `datos.jsonl` e índice) | Lo contrasté con el código del almacén |
| "hasta ahora que nomas tengo echo de las tareas" *(se adjuntó la captura del issue)* | Revisar el avance contra las casillas del issue | Lo comparé con el estado del issue |
| "adapta esta funcion para que pueda leer un archivo.json" *(se pegó `busquedaSecuencial` y un ejemplo de `datos.jsonl`)* | Obtener `leerJSONL` (lee el archivo línea por línea con `JSON.parse`) y `buscarEnArchivo`, que combina la lectura con la búsqueda secuencial | Probé las funciones con `datos.jsonl` y comprobé el número de comparaciones |
| "la tarea pide esto, que mas me falta" *(se adjuntó la captura del issue y el `.zip`)* | Revisar el proyecto contra las casillas y detectar lo pendiente: búsqueda binaria, retorno `{ registro, comparaciones }`, esta declaración y el PR. También señaló que `AlmacenOrdenado.test.js` estaba vacío y que los nombres de archivo no coincidían | Lo verifiqué abriendo los archivos del proyecto y ejecutando `npm test` |
| "entonces es menos optimo??" | Entender la diferencia entre leer todo el archivo con `readFileSync` y leerlo registro por registro: el número de comparaciones es igual, pero cambian los bytes leídos, la memoria (O(n) frente a O(1)) y el mejor caso | Lo contrasté con el enunciado ("leer el archivo registro por registro") |
| "como hago Devolver { registro, comparaciones } en ambos casos" | Obtener `buscarEnArchivo` con el nuevo retorno, una versión por línea (`leerRegistros`) y la búsqueda binaria sobre el archivo (`construirIndice`, lectura con `readSync` en el offset) | Corrí `npm test`; con `datos.jsonl`, el `unidadId` 700 se encontró con 700 comparaciones (secuencial) y 9 (binaria), con el mismo registro |
| "es necesario que haga algun .test.js?" y "dame el commit para ponerlo en el repo" | Decidir qué pruebas agregar y obtener los comandos de Git para el commit | Revisé `git status` antes de agregar archivos |
| "nunca hice el codigo de AlmacenOrdenado, se me olvido" | La IA generó `AlmacenOrdenado.test.js` (5 pruebas: archivo ordenado, índice ordenado, índice contiguo, offsets correctos con `readSync` y arreglo original sin modificar) y `busquedaArchivo.test.js` | Las pruebas pasan con el resto del proyecto |
| "ya tengo la funcion busqueda binaria, adapta la funcion de mi companero para que pueda leer archivos.json" *(se pegó la función `busquedaBinaria` de un compañero)* | Reutilizar su función sobre el índice y agregar `buscarBinariaEnArchivo` (busca la posición en el índice y lee solo ese registro con `readSync`) y `construirIndice` | Su función quedó sin cambios; las pruebas de arreglos y las nuevas pasan |
| "para que son las funciones construiIndice y buscarBinariaEnElArchivo" | Entender para qué sirven ambas funciones | Lo relacioné con la casilla del issue sobre la búsqueda binaria |
| "y si pasa mi test??" *(se pegó la prueba de `busquedaBinaria`)* y los mensajes de error de `node --test` | Comprobar que la prueba existente sigue pasando y depurar un fallo de `import` (dependencia de una función que no existía en mi `busquedaSecuencial.js`); `construirIndice` quedó sin esa dependencia | Reejecuté la prueba y `npm test` |
| *(se pegó `busquedaSecuencial.js`)* | Comprobar mi versión contra `busquedaArchivo.test.js`: faltaba el valor por defecto `campo = "unidadId"` en `buscarEnArchivo` | Con el cambio, las pruebas pasan |
| "dame los promts que utilizados y ponlos en la declaracion de IA" y "actualiza la informacion" | Redactar y actualizar esta sección | La revisé contra el historial de la conversación |

**Decisión propia:** en la búsqueda secuencial mantuve la lectura con `readFileSync` y `leerJSONL`, que carga el archivo completo antes de buscar. La IA me explicó que una lectura registro por registro usaría menos memoria y leería menos disco en el mejor caso, y me dio una versión (`leerRegistros`), pero decidí no usarla. El número de comparaciones no cambia. Quité `indice` del retorno de `buscarEnArchivo` para que devuelva `{ registro, comparaciones }`.

**Validación final:** ejecuté `npm test` en `server/` y comprobé que todas las pruebas pasan, incluidas las de `AlmacenOrdenado.test.js`, `busquedaArchivo.test.js` y `busquedaBinaria.test.js`. Verifiqué que `datos.jsonl` no se sube al repositorio (`.gitignore`) y que `benchmark.js` importa el generador de `generador.js`.

### Responsabilidad

Soy responsable de mi parte entregada. Entiendo cómo se ordenan los registros, cómo se calcula el offset en bytes (`Buffer.byteLength`, no la cantidad de caracteres), cómo el índice permite leer un solo registro con `readSync` y por qué la búsqueda binaria hace menos comparaciones y lecturas que la secuencial.


---

## AA2-U2 – Búsqueda binaria (Galo Benítez)

**Herramienta utilizada:** ChatGPT (OpenAI)

**Componente:** Búsqueda binaria
(`server/src/busqueda/busquedaBinaria.js`).

### Alcance del uso

Utilicé ChatGPT como apoyo para comprender los requisitos de la actividad, revisar la estructura del repositorio, implementar la búsqueda binaria iterativa, preparar las pruebas unitarias y comparar las complejidades teóricas y experimentales de la búsqueda secuencial y binaria. Revisé el código y ejecuté las pruebas para comprobar su funcionamiento.

### Prompts utilizados

#### 1. Orientación inicial sobre la actividad

**Prompt:**

> hola que tal jaja oye el dia de hoy tengo que hacer esta nueva actividad que me asignaron

**Material de contexto:** Se adjuntó una captura del Issue #8 con las instrucciones de la actividad.

**Uso del resultado:** Comprender los requisitos y organizar los pasos necesarios para realizar la actividad.

#### 2. Organización del trabajo con Git Bash

**Prompt:**

> o podemos hacerlo tambien desde el git bash?

**Uso del resultado:** Orientación sobre el uso de Git Bash para gestionar el repositorio y ejecutar pruebas.

#### 3. Uso de Visual Studio Code

**Prompt:**

> no seria mejor si el codigo lo hago con mi vusial studio code o solo se hace en el bash?

**Uso del resultado:** Organizar el trabajo utilizando Visual Studio Code para escribir el código y Git Bash para ejecutar comandos de Git y pruebas.

### Validación

Se ejecutaron las pruebas individuales de búsqueda binaria y las pruebas completas del servidor. Se obtuvieron 7 pruebas individuales aprobadas y 77 pruebas del servidor aprobadas. También se realizó una comparación de las comparaciones efectuadas por ambos algoritmos con 500.000 registros ordenados mediante MergeSort.

### Responsabilidad

Soy responsable de mi parte entregada. Entiendo cómo se ordenan los registros, cómo se calcula el offset en bytes (`Buffer.byteLength`, no la cantidad de caracteres) y cómo el índice permite leer un solo registro con `readSync`.


---

## AA2-U2 #10 – Generador de datos y benchmark de estrés (Domenica Narvaez)

**Herramienta:** Claude (Anthropic)

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| "Revisa el repo y dime qué ya hay hecho del AA2" | Conocer el avance del equipo y definir los nombres de las funciones que usa el benchmark (contrato) | Comparé lo que me dijo con las ramas y los issues en GitHub |
| "Revisa mi `benchmarkBusqueda.js` y corrige lo que este mal" | Correciones en `benchmarkBusqueda.js` para el issue #10: datos con semilla, ordenamiento con nuestro MergeSort, 1 000 claves de búsqueda (20 % inexistentes) y medición de tiempo, comparaciones y CPU | Lo ejecuté nuevamente con `node --expose-gc` y comprobé que, cuando faltan partes del equipo, avisa y las salta sin detenerse |

**Responsabilidad:** Revisé y entiendo el funcionamiento del benchmark. Soy responsable del contenido que entrego.

---

## AA3-U2 – Guía de pruebas para la defensa (Galo Benítez)

**Herramienta:** ChatGPT (OpenAI)

**Componente:** Matriz y ejecutor de pruebas para los módulos de ordenación, búsqueda y montículo mínimo.

**Archivos relacionados:**
- `pruebas/defensa.js`
- `pruebas/matriz_pruebas.md`
- `pruebas/Guia_Pruebas_Defensa_U2_Grupo03.md`

### Alcance del uso

Utilicé ChatGPT como apoyo para organizar la actividad asignada, revisar las pruebas unitarias existentes de los módulos desarrollados por el equipo y seleccionar casos representativos para la defensa. También me ayudó a estructurar un ejecutor automático de pruebas, preparar la matriz y organizar la documentación de la actividad. Revisé los archivos del repositorio y ejecuté el programa para comprobar los resultados.

### Prompts utilizados

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| Compartí el Issue #14 y solicité ayuda para organizar los entregables de la guía de pruebas para la defensa AA3-U2. | Identificar los requisitos de la actividad, los módulos que debían incluirse y los documentos solicitados. | Comparé la organización propuesta con las instrucciones del Issue #14. |
| Consulté cómo revisar las pruebas existentes de MergeSort, QuickSort, búsqueda secuencial, búsqueda binaria y MonticuloMin directamente desde la rama `main`. | Recuperar los casos desarrollados por los integrantes y seleccionar pruebas representativas para la matriz. | Revisé los archivos `MergeSort.test.js`, `QuickSort.test.js`, `busquedaSecuencial.test.js`, `busquedaBinaria.test.js` y `MonticuloMin.test.js`. |
| Solicité elaborar un ejecutor automático que integrara cinco casos de prueba para cada módulo, incluyendo casos normales y de borde, con resultados de aprobación o fallo. | Crear `pruebas/defensa.js` para ejecutar de forma conjunta los casos de ordenación, búsqueda y Heap. | Ejecuté `node pruebas/defensa.js` y comprobé que los 15 casos finalizaran correctamente, con 15 aprobados y 0 fallidos. |
| Consulté cómo organizar los casos en una matriz de pruebas con ID, módulo, descripción, entrada, salida esperada, tipo, comando y resultado. | Estructurar `pruebas/matriz_pruebas.md` y la guía de la defensa. | Revisé que la matriz incluyera las ocho columnas solicitadas y los cinco casos mínimos por módulo. |
| Solicité mejorar la presentación de la guía de pruebas, manteniendo un formato técnico sencillo y centrando el título y los datos institucionales. | Preparar `Guia_Pruebas_Defensa_U2_Grupo03.md` y su versión PDF. | Revisé la presentación del documento y comprobé que se conservaran las tablas y los casos de prueba. |

### Validación final

Se ejecutó `node pruebas/defensa.js`, obteniendo 15 pruebas aprobadas y 0 fallidas. Se verificaron los casos de ordenación, búsqueda y montículo mínimo, incluyendo los casos de borde correspondientes.

### Responsabilidad

Soy responsable del contenido final entregado. Revisé los casos seleccionados, comprobé el funcionamiento del ejecutor y verifiqué los resultados obtenidos antes de incorporarlos a la guía de pruebas.

---

## AA3-U2 #12 – Implementar Heap desde cero (Domenica Narvaez)

**Herramienta:** Claude (Anthropic)

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| "Ahora quiero hacer el AA3, dime qué tengo que hacer y no olvides explicarme la teoría" | Claude explicó qué es un Heap (árbol en arreglo, propiedad del heap, subir y bajar) y guio en la generación `Heap.js`, `Heap.test.js` y `Heap-BigO.md` | Revisé el código y sus comentarios para entender cada método; ejecuté `npm test` en `server/` y pasaron las 10 pruebas del Heap y las 87 del proyecto |

**Responsabilidad:** Revisé y entiendo el funcionamiento del Heap. Soy responsable del contenido que entrego.

---

## AA3-U2 #13 – Cola de prioridad con Heap integrada a la telemetría (Dario Chillogallo)

**Responsable:** @monao67 Dario Chillogallo
**Herramienta utilizada:** Gemini (Google)
**Componentes:** `server/src/heap/ColaPrioridad.js`, `server/src/heap/benchmarkHeap.js`, `server/test/ColaPrioridad.test.js`, `pruebas/matriz_cola_prioridad.md` y `resultados_heap.csv`.

### Alcance del uso

Utilicé Gemini como apoyo para comprender el flujo de ramas e integración del AA3, diseñar la envolvente `ColaPrioridad` sobre la clase `Heap` del equipo, conectar la ingesta de tramas desde `BufferCircular` evitando el problema de referencias reutilizadas de `leer()`, estructurar las 5 pruebas unitarias con `node:test` y construir el script de benchmark frente a `mergeSort`. Revisé, ejecuté y verifiqué todo el código y las mediciones antes de subir el Pull Request.

### Prompts utilizados

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| "estas son las presentacions... analiza las diapos, en esas presentaciones y explicaelas de forma q yo pueda explicar en la exposicion frente a la clase" *(se adjuntó el PDF de presentación de la Unidad 2)* | Comprender a profundidad las métricas de AA2 y el planteamiento de pilas de deltas para preparar la defensa oral | Contrasté las cifras con `resultados_busqueda.csv` y la estructura de `Pila.js` del repositorio |
| "Explica los entregables que se me ha asignado para esta actividad AA3" *(se adjuntaron las capturas de los issues #12–#16)* | Verificar dependencias entre ramas (`feat/heap` $\rightarrow$ `feature/heap-aa3`) y confirmar los entregables exactos del Issue #13 | Revisé `Heap.js` tras aprobar el merge y comprobé que `npm test` pasara las 87 pruebas base |
| "aprobe el merge, ahora ya esta la data de DOmenica... dime como empezar ya" | Generar `ColaPrioridad.js` (con comparador multicriterio e `ingestarDesdeBuffer`), `ColaPrioridad.test.js` y `benchmarkHeap.js` | Ejecuté `npm test` (todas las pruebas aprobadas) y corrí `node --expose-gc server/src/heap/benchmarkHeap.js`, verificando `resultados_heap.csv` (con $n=500\,000$, Heap tarda $50,35\text{ ms}$ frente a $448,34\text{ ms}$ de MergeSort) |
| "Añade a la matriz de la guía cinco casos de la cola de prioridad, con comandos y resultados" | Preparar `pruebas/matriz_cola_prioridad.md` con casos normal, borde y error | Verifiqué que los cinco IDs CP-HEAP-01 a CP-HEAP-05 coinciden con `ColaPrioridad.test.js` y pasan en `npm test` |

### Responsabilidad

Soy responsable del código y los resultados entregados. Entiendo cómo opera la cola de prioridad sobre el montículo binario en $\mathcal{O}(\log n)$, por qué clonar el objeto reutilizado de `BufferCircular.leer()` evita corrupción de datos y por qué extraer el Top-$k$ con Heap supera en tiempo y memoria a ordenar todo el arreglo con `MergeSort`.


---

## AA4-U2 #17 – Limpieza del código fuente final (Domenica Narvaez)

**Herramienta:** Claude (Anthropic)

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| "Esta es la tarea que tengo que hacer para este AA4, quiero que me guíes, no que hagas mi trabajo" | Orientación sobre qué revisar en una limpieza: `node_modules`, `.gitignore`, archivos sueltos, `console.log` de depuración y scripts de `package.json` | Revisé yo misma cada punto en el repositorio |
| "Revisa si lo que hice es correcto" | Claude detectó que al editar borré las reglas de `node_modules/` del `.gitignore`; las restauré | Confirmé con `git status` que `node_modules` volvió a estar ignorado |

**Responsabilidad:** Revisé y entiendo cada cambio de la limpieza. Soy responsable del contenido que entrego.

---

## Evaluación Sumativa U2 – Demo integrada, comparaciones y documentos de entrega (Domenica Narvaez)

**Herramienta:** Claude (Anthropic)

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| "Revisa si el reparto está bien y qué falta en el repositorio" | Detectar que la ordenación y la búsqueda no se usaban juntas sobre los datos del proyecto y que faltaban las comparaciones de la ordenación | Lo confirmé buscando los imports en `server/src/index.js` y revisando `resultados.csv` |
| "Revisa y corrige el informe y el cuadro comparativo con lo que está en el repositorio" | Borrador de `Informe_Final_ABPr_U2` y `Cuadro_Comparativo_Rendimiento_U2` a partir de los CSV | Comparé las tablas con `resultados.csv`, `resultados_busqueda.csv` y `resultados_heap.csv` |
| (mismo pedido) | Scripts `pruebas/demoIntegrada.js` y `benchmarks/comparacionesOrdenamiento.js` | Los ejecuté: la demo da 2 340 comparaciones con secuencial y 12 con binaria para una unidad inexistente; `npm test` y `node pruebas/defensa.js` siguen aprobando |

**Responsabilidad:** Entiendo el funcionamiento de los dos scripts y de cada cifra del informe. Soy responsable del contenido que entrego.

---

feat/aa1-u3-justificar-arboles
## AA1-U3 #102 – Jerarquía de nodos y árboles binarios

**Herramienta:** Copilot SDK en VS Code. **Componente:** fragmento LaTeX
`docs/aa1_u3_seccion_2_1.tex`.

### Prompt y uso

**Prompt:** «Realiza el issue AA1-U3: Justificar jerarquía de nodos y árboles binarios».

Se utilizó IA como apoyo para redactar la responsabilidad de las clases
solicitadas, organizar la comparación de complejidades entre arreglo ordenado,
lista enlazada, BST y AVL, y explicar la degradación de un BST con claves
crecientes de telemetría.

### Revisión y responsabilidad

Se contrastó el alcance descrito con el módulo BST existente en el repositorio.
La tabla expresa costos teóricos y el texto distingue las clases y operaciones
que todavía no están implementadas. El equipo debe revisar el borrador y
cotejar la explicación del experimento con el material del APE09 antes de
entregarlo; es responsable de la versión final.

## AA1-U3 – Diagrama de clases jerárquico y rama de la Unidad 03 (Domenica Narvaez)

**Herramienta:** Claude (Anthropic)

| Prompt | Para qué lo usé | Cómo validé |
|---|---|---|
| "Reparte el AA1 de la unidad 3 y orientame para realizar la primera parte" *(adjunté instrucciones y rúbrica)* | Propuesta de clases de árboles (`NodoArbol`, `NodoBST`, `NodoAVL`, `NodoGeneral`, `ArbolBinario`, `ArbolBinarioBusqueda`, `ArbolAVL`, `ArbolGeneral`, `ArbolRedSITU`, `Recorridos`, `IndiceTelemetria`) y diagrama en PlantUML (`docs/u3/diagramaClases.puml`) | Abrí el `.puml` en un editor PlantUML en línea y revisé cada clase y relación |
| "Ajusta el diagrama, dime que debería añadir para que sea real y práctico al proyecto" | Ajuste del diseño al código existente: clave (`ts`, `unidadId`), copia de la trama porque `BufferCircular.leer()` reutiliza el objeto, poda por ventana de tiempo y construcción de `ArbolRedSITU` desde `RUTAS_SITU` | Comparé las relaciones con `ingesta.js`, `bufferCircular.js` y `rutasSitu.js` del repositorio |
| (mismo pedido) | Cambio de `module.exports` a `export` en `arbolBinarioBusqueda.js`, porque el proyecto usa módulos ESM | Claude lo probó importando la clase con `import`; yo ejecuté `npm test` y las pruebas siguen pasando |

**Responsabilidad:** Entiendo el diagrama y cada relación con los módulos previos. Soy responsable del contenido que entrego.

---

## AA1-U3 - Verificación de integración U2-U3 (Issue #104)

**Responsable:** Galo Benítez
**Herramienta utilizada:** ChatGPT (OpenAI)
**Componente:** Verificación de la arquitectura de clases y pruebas del árbol binario de búsqueda.

### Alcance del uso

Utilicé ChatGPT como apoyo para comprender las actividades asignadas en GitHub, revisar la arquitectura de clases de la Unidad 3 y comprobar que los módulos de ordenamiento, búsqueda, almacenamiento y gestión de prioridades de la Unidad 2 conservaran su funcionamiento.

También recibí apoyo para preparar las pruebas automatizadas del árbol binario de búsqueda y organizar la documentación de integración U2-U3. Revisé el código generado, ejecuté las pruebas desde Git Bash y comprobé los resultados antes de incluirlos en el proyecto.

### Consultas realizadas

| Consulta | Uso del resultado | Cómo validé |
|---|---|---|
| Orientación sobre cómo trabajar con el Issue #104 mediante Git Bash, Visual Studio Code y GitHub. | Organizar el trabajo en la rama `feature/arboles-u3`. | Comprobé la rama y su sincronización con el repositorio remoto. |
| Revisión de la arquitectura y de los módulos existentes de U2 y U3. | Identificar las clases implementadas y las relaciones propuestas en el diagrama. | Revisé los archivos fuente y el diagrama UML del proyecto. |
| Apoyo para preparar pruebas del árbol binario de búsqueda. | Crear `server/test/arbolBinarioBusqueda.test.js` con ocho casos de prueba. | Ejecuté las pruebas individuales y comprobé sus resultados. |
| Apoyo para organizar la documentación de verificación U2-U3. | Preparar `docs/u3/verificacion-integracion-u2-u3.md`. | Revisé el contenido y comprobé los resultados obtenidos en el proyecto. |

*Las consultas de la tabla están resumidas y no constituyen transcripciones literales de todos los mensajes.*

### Resultados de validación

- Pruebas iniciales del proyecto: 179 aprobadas.
- Pruebas específicas del árbol binario de búsqueda: 8 aprobadas.
- Ejecución general posterior: 187 aprobadas y 0 fallidas.
- Versión de Node.js utilizada: v24.21.0.

### Responsabilidad

Revisé y ejecuté el código y las pruebas incorporadas, comprobé los resultados y revisé la documentación preparada. Soy responsable de verificar el trabajo que presento y de comprender el funcionamiento de las pruebas realizadas.
feature/arboles-u3
