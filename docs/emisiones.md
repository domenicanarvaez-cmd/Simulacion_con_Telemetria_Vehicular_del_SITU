# Emisiones de CO₂ por ruta y por tramo (RUT-7)

## Fórmula

```
kg CO₂ = km recorridos × factor_km + minutos detenido × factor_ralentí
```

- **km recorridos**: largo del tramo (de OSRM, RUT-4).
- **minutos detenido**: tiempo promedio con el bus detenido y el motor encendido, medido con la telemetría (`AcumuladorTramos`).
- **factor_km**: kg de CO₂ por km recorrido.
- **factor_ralentí**: kg de CO₂ por minuto en **ralentí**, es decir, con el motor encendido y el bus sin moverse.

El cálculo está en `server/src/rutas/emisiones.js` (`factoresEmision`, `kgCO2PorRecorrido`). En `evaluadorRutas.js` se aplica por tramo (`emisionesTramo`, `emisionesPorTramo`) y por ruta (`emisionesRuta`, que suma los tramos de la ruta).

## Factores (server/src/config.js → `factores`)

| Dato | Valor de la fuente | Conversión | Valor en `config.js` |
|---|---|---|---|
| Consumo en marcha, bus urbano diésel | 4,86 millas por galón [1] | 3,785 L ÷ (4,86 × 1,609 km) | `consumoLporKm` = 0,484 L/km |
| Consumo en ralentí, bus urbano diésel | 0,97 galones por hora [2] | 0,97 × 3,785 L | `consumoRalentiLporH` = 3,67 L/h |
| CO₂ por combustión de diésel | 10,21 kg CO₂ por galón [3] | 10,21 ÷ 3,785 L | `factorKgCO2porL` = 2,697 kg/L |

Factores directos que resultan:

- factor_km = 0,484 L/km × 2,697 kg/L ≈ **1,31 kg CO₂/km**
- factor_ralentí = (3,67 L/h ÷ 60) × 2,697 kg/L ≈ **0,165 kg CO₂/min**

Por ejemplo, un tramo de 2 km en el que el bus pasa 3 minutos detenido emite 2 × 1,31 + 3 × 0,165 ≈ 3,1 kg de CO₂.

## Origen de los datos: Loja y EE. UU.

No se encontraron datos públicos de consumo de combustible de los buses del SITU ni del Consorcio de Loja. Por eso los datos del cálculo vienen de dos lugares:

| Dato | Origen | De dónde sale |
|---|---|---|
| Rutas, paradas y sentido (ida y retorno) de las líneas 2, 7 y 10 | **Loja** | `shared/telemetria_rutas_loja.json` (paradas del SITU, OpenStreetMap) |
| Km de cada tramo y tiempo sin tráfico | **Loja** | OSRM sobre las calles de Loja en OpenStreetMap (RUT-4) |
| Minutos detenido y tiempo real por tramo | **Loja** (simulado) | Telemetría del simulador sobre las rutas reales, con las zonas de congestión de Loja (SHA-2) |
| Consumo en marcha (L/km) | **EE. UU.** | Buses urbanos diésel medidos por NREL [1] |
| Consumo en ralentí (L/h) | **EE. UU.** | Tabla del Departamento de Energía con datos de Argonne [2] |
| kg de CO₂ por litro de diésel | **EE. UU.** (vale en cualquier país) | EPA [3]. Depende de la química del diésel, no del lugar |

## Limitaciones

- Los dos consumos son de buses urbanos de EE. UU. Un bus del SITU puede gastar distinto por su tamaño, su motor, su edad y las pendientes de Loja. Si el Consorcio entrega su consumo real, se cambian `CONSUMO_L_KM` y `RALENTI_L_H` (en `config.js` o como variables de entorno) sin tocar el código.
- Solo se cuenta el CO₂ del escape (de la combustión), sin la producción ni el transporte del combustible.
- No se considera la pendiente de las calles ni la carga de pasajeros.

## Referencias

[1] M. Jeffers, L. Eudy, E. Bigelow, G. Olberding y A. Posner, "Duluth Transit Authority battery-electric bus evaluation," National Renewable Energy Laboratory, Golden, CO, EE. UU., Rep. NREL/TP-5400-83038, sep. 2022. [En línea]. Disponible: https://www.nrel.gov/docs/fy22osti/83038.pdf

[2] U.S. Department of Energy, Vehicle Technologies Office, "Fuel consumption at idle for selected gasoline and diesel vehicles," datos de Argonne National Laboratory, Idling Reduction Savings Calculator. [En línea]. Disponible: https://www.energy.gov/node/1017831 (consultado: 13 dic. 2026).

[3] U.S. Environmental Protection Agency, "Emission factors for greenhouse gas inventories," GHG Emission Factors Hub, jun. 2024, tabla 2. [En línea]. Disponible: https://www.epa.gov/system/files/documents/2024-02/ghg-emission-factors-hub-2024.pdf
