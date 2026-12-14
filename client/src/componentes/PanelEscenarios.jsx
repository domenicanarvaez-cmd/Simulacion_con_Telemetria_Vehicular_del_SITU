
import { useState } from 'react';

/** Hora local hh:mm:ss de una marca de tiempo. */
const hora = (ts) => new Date(ts).toLocaleTimeString('es-EC', { hour12: false });

/**
 * Panel de escenarios con selector, Deshacer, Rehacer e historial.
 */
export default function PanelEscenarios({
  escenarios,
  error,
  onDeshacer,
  onRehacer,
  lineas = [],
  onAplicar
}) {
  const [lineaSeleccionada, setLineaSeleccionada] = useState('');

  const historial = escenarios?.historial ?? [];
  const rehacer = escenarios?.rehacer ?? [];

  const propuestas = lineas.filter(
    (linea) => !linea.mismaRuta && linea.propuesta
  );

  const propuestaElegida = propuestas.find(
    (linea) => String(linea.id) === lineaSeleccionada
  );

  const escenarioActual =
    historial[0]?.descripcion ?? 'Recorrido original';

  return (
    <section className="panel">
      <div className="encabezado-panel">
        <h2>Escenarios de ruta</h2>

        <div className="botones">
          <button
            type="button"
            onClick={onDeshacer}
            disabled={!escenarios?.puedeDeshacer}
          >
            Deshacer
          </button>

          <button
            type="button"
            onClick={onRehacer}
            disabled={!escenarios?.puedeRehacer}
          >
            Rehacer
          </button>
        </div>
      </div>

      <div className="selector-escenario">
        <label htmlFor="selector-escenario">
          Escenarios predefinidos
        </label>

        <div className="selector-escenario-controles">
          <select
            id="selector-escenario"
            value={lineaSeleccionada}
            onChange={(e) => setLineaSeleccionada(e.target.value)}
          >
            <option value="">Selecciona una propuesta...</option>

            {propuestas.map((linea) => (
              <option key={linea.id} value={linea.id}>
                {linea.nombre} — Ruta propuesta
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!propuestaElegida}
            onClick={() => {
              onAplicar(Number(lineaSeleccionada));
              setLineaSeleccionada('');
            }}
          >
            Aplicar escenario
          </button>
        </div>
      </div>

      <p className="escenario-actual">
        Escenario actual: <strong>{escenarioActual}</strong>
      </p>

      {error && <p className="aviso">{error}</p>}

      {historial.length === 0 && rehacer.length === 0 ? (
        <p className="vacio">
          Sin cambios aplicados. Todas las líneas usan su recorrido original.
        </p>
      ) : (
        <ol className="historial">
          {historial.map((c, i) => (
            <li key={`h${c.ts}-${i}`}>
              <span>{hora(c.ts)}</span>
              {' '}{c.descripcion}
              {i === 0 && <em> (último cambio)</em>}
            </li>
          ))}

          {rehacer.map((c, i) => (
            <li
              key={`r${c.ts}-${i}`}
              className="deshecho"
            >
              <span>{hora(c.ts)}</span>
              {' '}{c.descripcion}
              {' '}<em>(deshecho)</em>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
