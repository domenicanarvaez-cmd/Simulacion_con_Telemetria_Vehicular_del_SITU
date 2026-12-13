# Prueba de carga ING-8

Se ejecutó el servidor con el simulador a 10 Hz durante 10 segundos por caso.
Los datos corresponden al promedio de los eventos `metricas` recibidos por el
dashboard; la memoria se expresa en MiB.

| Buses | Hz | Tramas enviadas | Tramas procesadas | Tramas/s | Latencia promedio (ms) | Heap promedio (MiB) | Tramas perdidas |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | 10 | 990 | 990 | 89,91 | 14,93 | 10,53 | 0 |
| 50 | 10 | 4 950 | 4 950 | 449,82 | 30,57 | 10,31 | 0 |
| 100 | 10 | 9 900 | 9 900 | 899,55 | 26,05 | 10,85 | 0 |
| 200 | 10 | 19 800 | 19 800 | 1 798,18 | 28,37 | 11,07 | 0 |

## Conclusión

El sistema procesó las 19 800 tramas del caso de 200 buses sin pérdidas. La
latencia promedio se mantuvo por debajo de 31 ms en los cuatro casos y el heap
promedio solo aumentó de 10,53 MiB a 11,07 MiB. Por tanto, con la configuración
probada, el servidor soporta 200 buses a 10 Hz sin pérdida de tramas ni un
crecimiento significativo de latencia o memoria.
