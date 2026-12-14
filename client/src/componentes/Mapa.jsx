/*
Renderizado de unidades en tiempo real + controles de visualización
Añade:
- Normalización segura de flota
- Marcadores diferecniados para buses activos (verde en movimiento, ambar para detenidos)
- filtro rápido por linea y contador en vivo de unidades activas
*/
import { LISTA_RUTAS_SITU } from '../../../shared/rutasSitu.js';
import { ZONAS_CONGESTION } from '../../../shared/zonasCongestion.js';
import { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Polyline,
  Polygon,
  Circle,
  CircleMarker,
  Popup,
  Tooltip,
  useMap
} from 'react-leaflet';
import { unirRecorrido } from './unirRecorrido.js';

const CENTRO_LOJA = [-3.99, -79.20];
const COLOR_CABINA = '#F9A825';

const PALETA = [
  '#1565C0',
  '#D32F2F',
  '#2E7D32',
  '#7B1FA2',
  '#EF6C00',
  '#00838F',
  '#AD1457',
  '#5D4037',
  '#455A64',
  '#827717',
  '#283593'
];

const NOMBRES_RUTAS_SIMULADAS = {
  0: 'C1',
  1: 'L2',
  2: 'L7',
  3: 'L10'

};

function obtenerIdRelacion(feature) {
  const id = feature.properties?.['@id'];
  if (!id?.startsWith('relation/')) return null;
  return id.slice('relation/'.length);
}

function normalizarRef(ref, id) {
  return String(ref || `Ruta-${id}`)
    .replace(/\s+/g, '')
    .toUpperCase();
}

function convertirGeometria(geometry) {
  const convertirPunto = ([lng, lat]) => [lat, lng];

  if (geometry?.type === 'LineString') {
    return [geometry.coordinates.map(convertirPunto)];
  }
  if (geometry?.type === 'MultiLineString') {
    return geometry.coordinates.map(segmento => segmento.map(convertirPunto));
  }
  return [];
}

function AjustarVista({ posiciones }) {
  const mapa = useMap();

  useEffect(() => {
    if (posiciones.length > 0) {
      mapa.fitBounds(posiciones, {
        padding: [25, 25],
        maxZoom: 14
      });
    }
  }, [mapa, posiciones]);

  return null;
}

export default function Mapa({ flota = null, zonas = [], red = null, comparacion = null }) {
  const [geojson, setGeojson] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mostrarBuses, setMostrarBuses] = useState(true);
  const [filtroRuta, setFiltroRuta] = useState('TODAS');
  const zonasVisibles = useMemo(() => {
  const datosPorId = new Map(
    zonas.map((zona) => [zona.id, zona])
  );

  return ZONAS_CONGESTION
    .filter((zona) => datosPorId.has(zona.id))
    .map((zona) => ({
      ...zona,
      ...datosPorId.get(zona.id)
    }));
}, [zonas]);

  // DASH-8: coordenadas de la ruta alternativa propuesta.
  const posicionesAlternativa = useMemo(() => {
    if (!red?.nodos || !comparacion?.propuesta?.nodos) return [];

    const nodosPorId = new Map(
      red.nodos.map((nodo) => [
        String(nodo.id),
        [Number(nodo.lat), Number(nodo.lng)]
      ])
    );

    const puntos = comparacion.propuesta.nodos.map(
      (id) => nodosPorId.get(String(id))
    );

    if (puntos.some((p) => !p || !p.every(Number.isFinite))) return [];
    return puntos;
  }, [red, comparacion]);


  useEffect(() => {
    const controlador = new AbortController();

    fetch(`${import.meta.env.BASE_URL}data/rutas_situ_loja.geojson`, {
      signal: controlador.signal
    })
      .then(response => {
        if (!response.ok) {
          throw new Error(`No se pudo cargar el GeoJSON: ${response.status}`);
        }
        return response.json();
      })
      .then(datos => {
        setGeojson(datos);
        setError('');
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      });

    return () => controlador.abort();
  }, []);

 // Indice de IDś de rutas para filtrar y asignar colores a buses
 const COLOR_BUS_POR_RUTA = Object.fromEntries(
  LISTA_RUTAS_SITU.map(r => [r.id.toUpperCase(), r.color])
);

  // Extraer y filtrar unidades activas desde la instantánea de Socket.IO
  const unidadesActivas = useMemo(() => {
    if (!flota) return [];
    const lista = Array.isArray(flota)
      ? flota
      : Array.isArray(flota.unidades)
        ? flota.unidades
        : Object.values(flota);

    return lista
      .map((u, idx) => {
        // Caso 1: Formato tupla compacto del servidor [unidadId, lineaIdx, lat, lng, velocidad]
        if (Array.isArray(u) && u.length >= 5) {
          const [id, rutaCodigo, lat, lng, velocidad, detenido] = u;
          return {
            id: id ?? idx + 1,
            rutaId: NOMBRES_RUTAS_SIMULADAS[rutaCodigo] ?? `Ruta ${rutaCodigo}`,
            trayectoId: '',
            lat: Number(lat),
            lng: Number(lng),
            velocidad: Number(velocidad ?? 0),
            detenido: typeof detenido === 'boolean' ? detenido : Number(velocidad ?? 0) < 1,
            zona: null
          };
        }

        // Caso 2: Formato objeto { unidadId, rutaId, lat, lng, velocidad, ... }
        if (u && typeof u === 'object') {
          const ruta = String(u.rutaId || u.linea || '').toUpperCase();
          return {
            id: u.unidadId ?? u.id ?? idx + 1,
            rutaId: ruta,
            trayectoId: u.trayectoId || '',
            lat: Number(u.lat),
            lng: Number(u.lng),
            velocidad: Number(u.velocidad ?? 0),
            detenido: Boolean(u.detenido || Number(u.velocidad ?? 0) < 1),
            zona: u.zona || null
          };
        }

        return null;
      })
      .filter(u => u && Number.isFinite(u.lat) && Number.isFinite(u.lng))
      .filter(u => filtroRuta === 'TODAS' || u.rutaId === filtroRuta);
  }, [flota, filtroRuta]);

  // Procesar las rutas estáticas, colores y paradas
  const datosMapa = useMemo(() => {
    const vacio = {
      rutas: [],
      paradas: [],
      plataformas: [],
      leyenda: [],
      posiciones: [],
      sinNombre: 0,
      incompletas: 0
    };
    if (!geojson?.features) return vacio;

    const elementos = geojson.features;

    const rutasOriginales = elementos.filter(feature => {
      const p = feature.properties || {};
      return (
        obtenerIdRelacion(feature) !== null &&
        p.type === 'route' &&
        p.route === 'bus' &&
        ['LineString', 'MultiLineString'].includes(feature.geometry?.type)
      );
    });

    const grupos = new Map();

    for (const feature of rutasOriginales) {
      const p = feature.properties;
      const id = obtenerIdRelacion(feature);
      const ref = normalizarRef(p.ref, id);

      if (!grupos.has(ref)) {
        grupos.set(ref, { ref, nombres: [], rutas: [] });
      }
      const grupo = grupos.get(ref);
      grupo.rutas.push(feature);
      if (p.name && !grupo.nombres.includes(p.name)) {
        grupo.nombres.push(p.name);
      }
    }

    const colorPorLinea = new Map(
      [...grupos.keys()].map((ref, i) => [ref, PALETA[i % PALETA.length]])
    );

    const rutas = rutasOriginales.map(feature => {
      const p = feature.properties;
      const id = obtenerIdRelacion(feature);
      const ref = normalizarRef(p.ref, id);

      return {
        id,
        ref,
        nombre: p.name || ref,
        desde: p.from || '',
        hasta: p.to || '',
        color: colorPorLinea.get(ref),
        fixme: Boolean(p.fixme),
        caminos: unirRecorrido(convertirGeometria(feature.geometry))
      };
    });

    const rutasPorId = new Map(rutas.map(ruta => [ruta.id, ruta]));

    const paradas = elementos.flatMap(feature => {
      const p = feature.properties || {};
      if (
        feature.geometry?.type !== 'Point' ||
        !['stop_position', 'platform'].includes(p.public_transport)
      ) {
        return [];
      }

      const relaciones = Array.isArray(p['@relations']) ? p['@relations'] : [];
      const asociadas = [
        ...new Map(
          relaciones
            .map(relacion => rutasPorId.get(String(relacion.rel)))
            .filter(Boolean)
            .map(ruta => [ruta.id, ruta])
        ).values()
      ];

      const cabina = p.shelter === 'yes';
      if (asociadas.length === 0 && !cabina) return [];

      const [lng, lat] = feature.geometry.coordinates;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

      const nombreRegistrado = p.name || p['name:es'] || '';
      const etiquetasRutas = [...new Set(asociadas.map(ruta => ruta.nombre))];
      const referencias = [...new Set(asociadas.map(ruta => ruta.ref))];

      return [{
        id: p['@id'] || `${lat}-${lng}`,
        posicion: [lat, lng],
        nombre: nombreRegistrado || 'Parada de bus',
        tieneNombre: Boolean(nombreRegistrado),
        rutas: etiquetasRutas,
        cabina,
        color: cabina
          ? COLOR_CABINA
          : referencias.length === 1
            ? colorPorLinea.get(referencias[0])
            : '#263238'
      }];
    });

    const plataformas = elementos.flatMap(feature => {
      const p = feature.properties || {};
      if (p.public_transport !== 'platform' || feature.geometry?.type !== 'Polygon') {
        return [];
      }

      const relaciones = Array.isArray(p['@relations']) ? p['@relations'] : [];
      const asociadas = [
        ...new Map(
          relaciones
            .map(relacion => rutasPorId.get(String(relacion.rel)))
            .filter(Boolean)
            .map(ruta => [ruta.id, ruta])
        ).values()
      ];

      if (asociadas.length === 0) return [];

      const posiciones = feature.geometry.coordinates.map(anillo =>
        anillo.map(([lng, lat]) => [lat, lng])
      );
      const referencias = [...new Set(asociadas.map(ruta => ruta.ref))];
      const etiquetasRutas = [...new Set(asociadas.map(ruta => ruta.nombre))];
      const cabina = p.shelter === 'yes';

      return [{
        id: p['@id'] || feature.id,
        nombre: p.name || 'Plataforma de bus',
        posiciones,
        rutas: etiquetasRutas,
        cabina,
        color: cabina
          ? COLOR_CABINA
          : referencias.length === 1
            ? colorPorLinea.get(referencias[0])
            : '#263238'
      }];
    });

    const leyendaRutas = [...grupos.values()].map(grupo => {
      const direcciones = grupo.nombres
        .map(nombre => nombre.replace(/^\s*L\s*\d+\s*/i, ''))
        .filter(Boolean);

      return {
        ref: grupo.ref,
        color: colorPorLinea.get(grupo.ref),
        nombre: direcciones.length > 0
          ? `${grupo.ref} · ${[...new Set(direcciones)].join(' / ')}`
          : grupo.ref,
        muestra: 'linea'
      };
    });

    const hayCabinas =
      plataformas.some(plataforma => plataforma.cabina) ||
      paradas.some(parada => parada.cabina);
    const leyendaCabinas = hayCabinas
      ? [{
          ref: 'cabinas-transporte',
          color: COLOR_CABINA,
          nombre: 'Cabinas de Transporte',
          muestra: 'area'
        }]
      : [];

    const leyenda = [...leyendaRutas, ...leyendaCabinas];
    const posiciones = rutas.flatMap(ruta => ruta.caminos.flat());

    return {
      rutas,
      paradas,
      plataformas,
      leyenda,
      posiciones,
      sinNombre: paradas.filter(p => !p.tieneNombre).length,
      incompletas: rutas.filter(r => r.fixme).length
    };
  }, [geojson]);

  const rutasVisibles = useMemo(() => {
    if (filtroRuta === 'TODAS') return datosMapa.rutas;
    return datosMapa.rutas.filter(r => r.ref === filtroRuta);
  }, [datosMapa.rutas, filtroRuta]);

  return (
    <section className="panel panel-mapa-real">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
        <h2 style={{ margin: 0 }}>Mapa de Loja - Rutas del transporte SITU</h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
            Unidades en vivo: {unidadesActivas.length}
          </span>

          <select
            value={filtroRuta}
            onChange={(e) => setFiltroRuta(e.target.value)}
            aria-label="Filtrar línea"
            style={{ padding: '4px 8px', borderRadius: '4px' }}
          >
           <option value="TODAS">Todas las líneas</option>
            {LISTA_RUTAS_SITU.map(r => (
              <option key={r.id} value={r.id}>{r.nombre}</option>
              ))}
          </select>

          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.88rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={mostrarBuses}
              onChange={(e) => setMostrarBuses(e.target.checked)}
            />
            Mostrar buses
          </label>
        </div>
      </div>

      {cargando && (
        <p className="estado-rutas">Cargando recorridos de OpenStreetMap...</p>
      )}

      {error && (
        <p className="error-rutas">Error al cargar las rutas: {error}</p>
      )}

      <div className="mapa-openstreetmap">
        <MapContainer center={CENTRO_LOJA} zoom={13} scrollWheelZoom={true}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* DASH-8: alternativa con trazo punteado */}
          {posicionesAlternativa.length > 1 && (
            <Polyline
              positions={posicionesAlternativa}
              pathOptions={{
                color: '#7c3aed',
                weight: 5,
                opacity: 0.95,
                dashArray: '9 8',
              }}
            >
              <Tooltip sticky>
                Ruta alternativa: {comparacion.nombre}
              </Tooltip>
            </Polyline>
          )}
           {/* DASH-5: zonas de congestión activas */}
          {zonasVisibles.map((zona) => {
            const colores = {
              alta: '#B71C1C',
              media: '#E53935',
              baja: '#FB8C00'
            };

            const color = colores[zona.intensidad] || '#FB8C00';

            const etiquetas = {
              alta: 'Alta',
              media: 'Media',
              baja: 'Baja'
            };

            return (
              <Circle
                key={`zona-${zona.id}`}
                center={[zona.area.lat, zona.area.lon]}
                radius={zona.area.radioM}
                pathOptions={{
                  color,
                  weight: 2,
                  opacity: 0.85,
                  fillColor: color,
                  fillOpacity: 0.25
                }}
              >
                <Tooltip sticky>
                  <strong>{zona.nombre}</strong>
                  <div>Congestión: {etiquetas[zona.intensidad]}</div>
                  <div>Buses en la zona: {zona.unidades}</div>
                  <div>Velocidad promedio: {zona.velocidadPromedio} km/h</div>
                  <div>Buses detenidos: {zona.detenidas}</div>
                </Tooltip>
              </Circle>
            );
          })}

          {geojson && (
            <>
              <AjustarVista posiciones={datosMapa.posiciones} />

              {/* Recorridos estáticos de las líneas */}
              {rutasVisibles.map(ruta => (
                <Polyline
                  key={`ruta-${ruta.id}`}
                  positions={
                    ruta.caminos.length === 1
                      ? ruta.caminos[0]
                      : ruta.caminos
                  }
                  pathOptions={{
                    color: ruta.color,
                    weight: 4,
                    opacity: 0.75,
                    lineCap: 'round',
                    lineJoin: 'round'
                  }}
                >
                  <Tooltip sticky>
                    <strong>{ruta.nombre}</strong>
                    {ruta.desde && ruta.hasta && (
                      <div>{ruta.desde} → {ruta.hasta}</div>
                    )}
                  </Tooltip>
                </Polyline>
              ))}

              {/* Plataformas de transporte */}
              {datosMapa.plataformas.map(plataforma => (
                <Polygon
                  key={`plataforma-${plataforma.id}`}
                  positions={plataforma.posiciones}
                  pathOptions={{
                    color: plataforma.color,
                    weight: 2,
                    fillColor: plataforma.color,
                    fillOpacity: 0.25
                  }}
                >
                  <Tooltip sticky>
                    <strong>{plataforma.nombre}</strong>
                    <div>{plataforma.cabina ? 'Cabina de transporte' : 'Plataforma de transporte'}</div>
                    <div>Rutas: {plataforma.rutas.join(', ')}</div>
                  </Tooltip>
                </Polygon>
              ))}

              {/* Paradas estáticas */}
              {datosMapa.paradas.map(parada => (
                <CircleMarker
                  key={`parada-${parada.id}`}
                  center={parada.posicion}
                  radius={5}
                  pathOptions={{
                    color: '#ffffff',
                    weight: 1.5,
                    fillColor: parada.color,
                    fillOpacity: 0.9
                  }}
                >
                  <Tooltip direction="top" offset={[0, -6]} className="tooltip-parada">
                    <strong>{parada.nombre}</strong>
                    {parada.cabina && <div>Cabina de transporte</div>}
                    {parada.rutas.length > 0 && <div>Rutas: {parada.rutas.join(', ')}</div>}
                  </Tooltip>
                </CircleMarker>
              ))}
            </>
          )}
          {/* Buses en movimiento en tiempo real */}
          {mostrarBuses && unidadesActivas.map(bus => {
            const colorRelleno = bus.detenido
              ? '#D32F2F'
              : COLOR_BUS_POR_RUTA[bus.rutaId] || '#10B981';

            return (
              <CircleMarker
                key={`bus-${bus.id}`}
                center={[bus.lat, bus.lng]}
                radius={9}
                pathOptions={{
                  color: '#ffffff',
                  weight: 2,
                  fillColor: colorRelleno,
                  fillOpacity: 1
                }}
              >
                <Tooltip direction="top" offset={[0, -8]}>
                  <strong>Unidad #{bus.id}</strong>
                  <div>Ruta: {bus.rutaId}</div>
                  <div>Velocidad: {bus.velocidad.toFixed(1)} km/h</div>
                  <div>Estado: {bus.detenido ? 'Detenido' : 'En movimiento'}</div>
                  {bus.trayectoId && <div>Trayecto: {bus.trayectoId}</div>}
                  {bus.zona && <div>Congestión: {bus.zona}</div>}
                </Tooltip>
                <Popup>
                  <strong>Bus {bus.id}</strong>
                  <div>Ruta: {bus.rutaId}</div>
                  <div>Velocidad: {bus.velocidad.toFixed(1)} km/h</div>
                  <div>Estado: {bus.detenido ? 'Detenido' : 'En movimiento'}</div>
                  {bus.trayectoId && <div>Trayecto: {bus.trayectoId}</div>}
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      {/* Leyenda de las líneas y estado de unidades */}
      <div className="leyenda-rutas" aria-label="Leyenda del mapa">
        {datosMapa.leyenda.map(item => (
          <div className="leyenda-ruta" key={item.ref}>
            <span
              className={item.muestra === 'area' ? 'leyenda-cabina-muestra' : 'leyenda-ruta-muestra'}
              style={{ backgroundColor: item.color, borderColor: item.color }}
            />
            <span>{item.nombre}</span>
          </div>
        ))}
        <div className="leyenda-ruta">
          <span
            className="leyenda-ruta-muestra"
            style={{ backgroundColor: '#D32F2F', borderColor: '#ffffff', borderRadius: '50%' }}
          />
          <span>Bus detenido</span>
        </div>
      </div>

      {geojson && (
        <p className="nota-rutas">
          {datosMapa.rutas.length} recorridos registrados ·{' '}
          {datosMapa.paradas.length} puntos registrados ·{' '}
          {unidadesActivas.length} unidades activas en simulación.
        </p>
      )}
    </section>
  );
}