# Documentación de Fuentes de Datos: Rutas SITU Loja

Este documento detalla el origen, alcance y estructura de los datos geográficos de transporte público almacenados en el directorio `shared/`.

## 1. Origen de los datos
* **Sistema de transporte:** Sistema Integrado de Transporte Urbano (SITU) – Ciudad de Loja, Ecuador.
* **Fuente de extracción:** Datos abiertos / OpenStreetMap (Overpass API) 
* **Fecha de recolección:** 04 de Diciembre de 2026
* **Método de procesamiento:** Los datos geográficos fueron depurados y estructurados en formato JSON para separar los vértices del recorrido (polilínea) de las paradas oficiales de cada sentido.

## 2. Cobertura incluida
Actualmente el dataset contempla **3 líneas** con sus respectivos trayectos de **Ida** y **Retorno** (6 recorridos en total):

| Línea | Identificadores en JSON | Descripción |
| :--- | :--- | :--- |
| **Línea 2** | `L2_Ida`, `L2_Retorno` | Troncal de la ciudad |
| **Línea 7** | `L7_Ida`, `L7_Retorno` | Trabaja en zona oeste de la ciudad, fuerte presencia en alumnado UNL |
| **Línea 10** | `L10_Ida`, `L10_Retorno` | Trabaja en zona este, fuerte presencia en alumnado UNL |

## 3. Ubicación y estructura en el proyecto
* **`shared/telemetria_rutas_loja.json`:** Archivo fuente con las coordenadas crudas (`lat`, `lon`) de paradas y vértices de ruta.
* **`shared/rutasSitu.js`:** Módulo adaptador que normaliza el JSON y exporta los objetos `RUTAS_SITU` y `LISTA_RUTAS_SITU` listos para ser consumidos por los componentes de mapa y visualización.

## 4. Limitaciones y consideraciones
* Las coordenadas están expresadas en el sistema de referencia estándar **WGS84 (EPSG:4326)** en formato `[latitud, longitud]`.
* Los trazados representan el recorrido vial habitual y pueden estar sujetos a desvíos temporales operativos del SITU.