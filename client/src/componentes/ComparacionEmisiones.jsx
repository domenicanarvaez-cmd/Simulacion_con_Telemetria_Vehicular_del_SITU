import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Legend,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(BarElement, CategoryScale, LinearScale, Legend, Tooltip);

const f2 = (valor) => Number(valor).toFixed(2);

export default function ComparacionEmisiones({ linea }) {
  if (!linea) {
    return (
      <section className="panel panel-comparacion-emisiones">
        <h2>Comparación de emisiones entre rutas</h2>
        <p>Selecciona una línea en la tabla de evaluación para comparar sus emisiones.</p>
      </section>
    );
  }

  if (!linea.propuesta) {
    return (
      <section className="panel panel-comparacion-emisiones">
        <h2>Comparación de emisiones: {linea.nombre}</h2>
        <p>No existe una ruta alternativa disponible para esta línea.</p>
      </section>
    );
  }

  const emisionesOriginal = Number(linea.original?.kgCO2 ?? linea.actual?.kgCO2);
  const emisionesAlternativa = Number(linea.propuesta.kgCO2);

  if (!Number.isFinite(emisionesOriginal) || !Number.isFinite(emisionesAlternativa)) {
    return (
      <section className="panel panel-comparacion-emisiones">
        <h2>Comparación de emisiones: {linea.nombre}</h2>
        <p>No hay datos suficientes para realizar la comparación.</p>
      </section>
    );
  }

  const ahorroKg = emisionesOriginal - emisionesAlternativa;
  const ahorroPorcentaje = emisionesOriginal > 0
    ? (ahorroKg / emisionesOriginal) * 100
    : 0;

  const etiquetaOriginal = 'Ruta original';

  const datos = {
    labels: [etiquetaOriginal, 'Alternativa propuesta'],
    datasets: [{
      label: 'Emisiones estimadas (kg CO₂)',
      data: [emisionesOriginal, emisionesAlternativa],
      backgroundColor: ['#64748b', '#7c3aed'],
      borderRadius: 6,
    }],
  };

  const opciones = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
    },
    scales: {
      y: {
        beginAtZero: true,
        title: { display: true, text: 'Kilogramos de CO₂' },
      },
    },
  };

  return (
    <section className="panel panel-comparacion-emisiones">
      <h2>Comparación de emisiones: {linea.nombre}</h2>

      <div className="grafico grafico-emisiones">
        <Bar data={datos} options={opciones} />
      </div>

      <div className={`resultado-emisiones ${ahorroKg >= 0 ? 'ahorro' : 'incremento'}`}>
        {ahorroKg > 0 ? (
          <>
            <strong>Ahorro estimado: {f2(ahorroKg)} kg CO₂ ({f2(ahorroPorcentaje)} %)</strong>
            <p>La alternativa propuesta reduce las emisiones estimadas.</p>
          </>
        ) : ahorroKg < 0 ? (
          <>
            <strong>Incremento estimado: {f2(-ahorroKg)} kg CO₂ ({f2(-ahorroPorcentaje)} %)</strong>
            <p>La alternativa propuesta genera más emisiones.</p>
          </>
        ) : (
          <strong>Las dos rutas tienen las mismas emisiones estimadas.</strong>
        )}
      </div>

      <p className="nota">
        Comparación basada en las estimaciones de CO₂ del evaluador de rutas.
      </p>
    </section>
  );
}
