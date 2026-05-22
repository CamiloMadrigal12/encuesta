import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import Navbar from "../components/Navbar";

type ResponseRow = {
  id: string;
  created_at: string;
  response_data: any;
};

type ChartItem = {
  label: string;
  value: number;
};

export default function Dashboard() {
  const [rows, setRows] = useState<ResponseRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadResponses = async () => {
    const { data, error } = await supabase
      .from("responses")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setRows(data);
    }

    setLoading(false);
  };

  useEffect(() => {
    loadResponses();

    const channel = supabase
      .channel("responses-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "responses" },
        () => loadResponses()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const stats = useMemo(() => {
    return {
      total: rows.length,
      edades: countBy(rows, "edad"),
      genero: countBy(rows, "genero"),
      barrios: countBy(rows, "barrio"),
      presidencial: countBy(rows, "presidencial"),
      aprueba: countBy(rows, "aprueba_alcalde"),
      imagen: countBy(rows, "imagen_alcalde"),
      copacabana: countBy(rows, "copacabana"),
      confianza: countBy(rows, "confianza_alcaldia"),
      alcalde: countBy(rows, "candidato_alcaldia"),
      corriente: countBy(rows, "corriente_politica"),
      conocidos: countArray(rows, "conoce"),
      percepcion: countNested(rows, "percepcion_personas"),
    };
  }, [rows]);

  if (loading) {
    return (
      <>
        <Navbar title="Dashboard de métricas" />
        <main className="dashboard-page">
          <section className="dashboard-loading">Cargando métricas...</section>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar title="Dashboard de métricas" />

      <main className="dashboard-page">
        <section className="dashboard-hero">
          <div>
            <h1>Dashboard de métricas</h1>
            <p>Comportamiento en tiempo real de la encuesta</p>
          </div>

          <button className="refresh-btn" onClick={loadResponses}>
            Actualizar
          </button>
        </section>

        <section className="dashboard-summary">
          <div className="summary-icon">👥</div>

          <div>
            <span>Total encuestas</span>
            <strong>{stats.total}</strong>
            <p>Encuestas registradas hasta el momento</p>
          </div>
        </section>

        <section className="vertical-chart-grid">
          <VerticalBarChart title="Edad" data={toChartData(stats.edades)} color="#f59e0b" />
          <VerticalBarChart title="Género" data={toChartData(stats.genero)} color="#ec4899" />
          <VerticalBarChart title="Barrio / Vereda" data={toChartData(stats.barrios)} color="#22c55e" />
          <VerticalBarChart title="Intención presidencial" data={toChartData(stats.presidencial)} color="#2563eb" />
          <VerticalBarChart title="Aprobación alcalde" data={toChartData(stats.aprueba)} color="#7c3aed" />
          <VerticalBarChart title="Imagen del alcalde" data={toChartData(stats.imagen)} color="#f97316" />
          <VerticalBarChart title="Cosas en Copacabana" data={toChartData(stats.copacabana)} color="#06b6d4" />
          <VerticalBarChart title="Confianza en la Alcaldía" data={toChartData(stats.confianza)} color="#8b5cf6" />
        </section>

        <section className="vertical-chart-grid wide">
          <VerticalBarChart title="Personas conocidas" data={toChartData(stats.conocidos)} color="#14b8a6" large />
          <VerticalBarChart title="Percepción positiva / negativa" data={toChartData(stats.percepcion)} color="#22c55e" />
          <VerticalBarChart title="Voto Alcaldía" data={toChartData(stats.alcalde)} color="#8b5cf6" large />
          <VerticalBarChart title="Corriente política" data={toChartData(stats.corriente)} color="#3b82f6" large />
        </section>
      </main>
    </>
  );
}

function VerticalBarChart({
  title,
  data,
  color,
  large = false,
}: {
  title: string;
  data: ChartItem[];
  color: string;
  large?: boolean;
}) {
  const maxValue = Math.max(...data.map((item) => item.value), 1);

  return (
    <article className={large ? "chart-card-vertical large" : "chart-card-vertical"}>
      <header className="chart-title-row">
        <div className="chart-dot" style={{ backgroundColor: color }} />
        <h2>{title}</h2>
      </header>

      {data.length === 0 ? (
        <p className="empty">Sin datos todavía.</p>
      ) : (
        <>
          <div className="vertical-bars">
            {data.map((item) => {
              const height = Math.max((item.value / maxValue) * 180, 8);

              return (
                <div className="vertical-bar-item" key={item.label}>
                  <strong>{item.value}</strong>

                  <div className="vertical-bar-track">
                    <div
                      className="vertical-bar-fill"
                      style={{
                        height: `${height}px`,
                        background: `linear-gradient(180deg, ${color}, ${color}cc)`,
                      }}
                    />
                  </div>

                  <span title={item.label}>{shortLabel(item.label)}</span>
                </div>
              );
            })}
          </div>

          <div className="chart-total">
            Total: {data.reduce((sum, item) => sum + item.value, 0)}
          </div>
        </>
      )}
    </article>
  );
}

function toChartData(data: Record<string, number>): ChartItem[] {
  return Object.entries(data)
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function shortLabel(label: string) {
  if (label.length <= 16) return label;
  return `${label.slice(0, 14)}…`;
}

function countBy(rows: ResponseRow[], key: string) {
  const result: Record<string, number> = {};

  rows.forEach((row) => {
    const value = row.response_data?.[key];
    if (!value) return;
    result[value] = (result[value] || 0) + 1;
  });

  return result;
}

function countArray(rows: ResponseRow[], key: string) {
  const result: Record<string, number> = {};

  rows.forEach((row) => {
    const values = row.response_data?.[key];
    if (!Array.isArray(values)) return;

    values.forEach((value) => {
      result[value] = (result[value] || 0) + 1;
    });
  });

  return result;
}

function countNested(rows: ResponseRow[], key: string) {
  const result: Record<string, number> = {};

  rows.forEach((row) => {
    const values = row.response_data?.[key];
    if (!values || typeof values !== "object") return;

    Object.entries(values).forEach(([person, perception]) => {
      const label = `${person} - ${perception}`;
      result[label] = (result[label] || 0) + 1;
    });
  });

  return result;
}