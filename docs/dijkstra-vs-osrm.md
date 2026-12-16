# Dijkstra propio frente a OSRM (RUT-9)

## Qué se compara

| | Dijkstra propio | OSRM |
|---|---|---|
| Estructuras | `Grafo` (lista de adyacencia) + `MonticuloMin` (montículo mínimo), de la materia | Servidor externo; por dentro usa *Contraction Hierarchies* o *Multi-Level Dijkstra* sobre todo el mapa de OpenStreetMap |
| Red de calles | Solo las calles que recorren las líneas 2, 7 y 10 (vértices de `shared/telemetria_rutas_loja.json`, unidos con `redDesdeTrayectos.js`) | Todas las calles de Loja |
| Dónde corre | En el mismo servidor, en memoria | Por internet (`router.project-osrm.org`) |
| Costo | O((V + E) log V) | Una petición HTTP por consulta |

## Cómo se mide

`node benchmarks/rut9-dijkstra-vs-osrm.js` (o `npm run bench:rut9`):

1. **Distinto tamaño:** tiempo medio de 20 ejecuciones de Dijkstra en cuadrículas de 10 × 10 a 300 × 300 nodos y en la red real del SITU.
2. **Mismas paradas:** para cada trayecto (L2, L7 y L10, ida y retorno), de la primera parada a la del medio y a la última, se calcula la distancia con Dijkstra y con OSRM y se mide cuánto tarda cada uno.

La tabla queda en `benchmarks/resultados-rut9.md`.

## Por qué OSRM en producción y Dijkstra como respaldo

**OSRM en producción**
- Conoce **todas** las calles de Loja, sus sentidos y sus giros permitidos (OpenStreetMap). Nuestra red solo tiene las calles por donde ya pasan los buses, así que no puede encontrar caminos por calles nuevas.
- Da la duración a flujo libre de cada tramo, que es la base del índice de congestión (RUT-5) y del cálculo de emisiones (RUT-7).
- Puede devolver rutas alternativas (RUT-8).

**Dijkstra propio como respaldo**
- **Funciona sin internet.** Si el servidor público de OSRM no responde o limita las peticiones (pasó en las pruebas de RUT-8), el sistema puede seguir calculando caminos.
- **Es mucho más rápido por consulta:** responde en fracciones de milisegundo porque no viaja por la red. OSRM tarda lo que demora la ida y vuelta por internet (ver la tabla).
- **Usa los tiempos medidos por telemetría:** el evaluador (`EvaluadorRutas.caminoMasRapido`) busca el camino de menor tiempo **real**, no el de calles vacías. OSRM no conoce el tráfico de Loja.
- Conserva las estructuras de la materia (grafo y montículo mínimo).

**En resumen:** OSRM da la geometría y los tiempos de referencia de la ciudad completa; Dijkstra, con los tiempos de la telemetría, decide sobre esa red cuando hace falta rapidez o no hay conexión.

## Cómo leer las diferencias de distancia

- Si **Dijkstra da más metros que OSRM**, OSRM encontró un atajo por una calle que ninguna línea recorre.
- Si **da casi lo mismo**, el bus ya va por el camino más corto.
- Si **Dijkstra da menos metros que OSRM**, hay dos causas: OSRM busca el camino más **rápido** (no el más corto), y puede preferir una avenida más larga; y la red propia une vértices a menos de 15 m, lo que a veces conecta calles paralelas o carriles opuestos y crea pasos que un bus real no podría hacer.
- Una diferencia muy grande (por ejemplo, L7 Retorno) aparece cuando el trayecto tiene pocas paradas registradas: Dijkstra solo puede seguir las calles por donde pasa el bus, y OSRM corta camino por otras calles.

## Resultados (13 dic. 2026)

- **Tiempo de respuesta:** Dijkstra tarda en promedio 0,34 ms por consulta; OSRM, unos 325 ms (la primera petición, 1,5 s, porque abre la conexión; las demás, unos 200-240 ms). Dijkstra es unas mil veces más rápido porque no sale a internet.
- **Escalabilidad:** de 100 a 90 000 nodos el tiempo de Dijkstra pasa de 0,17 ms a 140 ms, de acuerdo con O((V + E) log V). La red real del SITU (1 174 nodos) se resuelve en 0,13 ms.
- **Distancia:** en 4 de 12 pares la diferencia es menor al 1 % (el bus ya va por el camino más corto). En el resto, las diferencias se explican por las causas de la sección anterior.

La tabla completa está en `benchmarks/resultados-rut9.md`.
- Las paradas se ubican en el vértice más cercano de la red propia, así que puede haber unos metros de diferencia en cada extremo.
