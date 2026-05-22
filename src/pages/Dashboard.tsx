
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { LogOut, Download, RefreshCw } from "lucide-react";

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
    setLoading(true);

    const { data, error } = await supabase
      .from("responses")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) setRows(data);

    setLoading(false);
  };

  useEffect(() => {
    loadResponses();

    const channel = supabase
      .channel("responses-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "responses",
        },
        () => loadResponses()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const downloadCSV = () => {
    const headers = [
      "fecha",
      "edad",
      "genero",
      "barrio",
      "presidencial",
      "aprueba_alcalde",
      "imagen_alcalde",
      "copacabana",
      "confianza_alcaldia",
      "corriente_politica",
      "candidato_alcaldia",
      "otro_candidato",
      "conoce",
      "percepcion_personas",
    ];

    const csvRows = rows.map((row) => {
      const data = row.response_data || {};

      const exportData: Record<string, string> = {
        fecha: row.created_at || "",
        edad: data.edad || "",
        genero: data.genero || "",
        barrio: data.barrio || "",
        presidencial: data.presidencial || "",
        aprueba_alcalde: data.aprueba_alcalde || "",
        imagen_alcalde: data.imagen_alcalde || "",
        copacabana: data.copacabana || "",
        confianza_alcaldia: data.confianza_alcaldia || "",
        corriente_politica: formatCorriente(data.corriente_politica),
        candidato_alcaldia: data.candidato_alcaldia || "",
        otro_candidato: data.otro_candidato || "",
        conoce: Array.isArray(data.conoce) ? data.conoce.join(" | ") : "",
        percepcion_personas: formatNestedObject(data.percepcion_personas),
      };

      return headers
        .map((key) => `"${String(exportData[key] ?? "").replace(/"/g, '""')}"`)
        .join(",");
    });

    const csvContent = [headers.join(","), ...csvRows].join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "encuestas-copacabana.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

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
      conoce: countArray(rows, "conoce"),
      percepcionPersonas: countNested(rows, "percepcion_personas"),
    };
  }, [rows]);

  if (loading) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-loading">Cargando dashboard...</div>
      </main>
    );
  }

  return (
    <main className="dashboard-page">
      <section className="dashboard-topbar">
        <div>
          <h1>Dashboard de métricas</h1>
          <p>Comportamiento en tiempo real de la encuesta</p>
        </div>

        <div className="dashboard-actions">
          <button className="action-btn blue" onClick={loadResponses}>
            <RefreshCw size={18} />
            Actualizar
          </button>

          <button className="action-btn green" onClick={downloadCSV}>
            <Download size={18} />
            Descargar Excel
          </button>

          <button className="action-btn red" onClick={logout}>
            <LogOut size={18} />
            Cerrar sesión
          </button>
        </div>
      </section>

      <section className="dashboard-summary">
        <div className="summary-card">
          <span>Total encuestas</span>
          <strong>{stats.total}</strong>
        </div>
      </section>

      <section className="vertical-chart-grid">
        <VerticalBarChart title="Edad" data={toChartData(stats.edades)} color="#8b5cf6" />

        <VerticalBarChart title="Género" data={toChartData(stats.genero)} color="#ec4899" />

        <VerticalBarChart title="Barrio / Vereda" data={toChartData(stats.barrios)} color="#22c55e" />

        <VerticalBarChart
          title="Intención presidencial"
          data={toChartData(stats.presidencial)}
          color="#3b82f6"
          large
        />

        <VerticalBarChart
          title="Aprobación alcalde"
          data={toChartData(stats.aprueba)}
          color="#f97316"
        />

        <VerticalBarChart title="Imagen alcalde" data={toChartData(stats.imagen)} color="#14b8a6" />

        <VerticalBarChart
          title="Situación Copacabana"
          data={toChartData(stats.copacabana)}
          color="#eab308"
        />

        <VerticalBarChart
          title="Confianza Alcaldía"
          data={toChartData(stats.confianza)}
          color="#6366f1"
        />

        <VerticalBarChart
          title="Voto Alcaldía"
          data={toChartData(stats.alcalde)}
          color="#7c3aed"
          large
        />

        <VerticalBarChart
          title="Corriente política"
          data={toChartData(stats.corriente)}
          color="#06b6d4"
        />

        <VerticalBarChart
          title="Personas que conoce o ha oído hablar"
          data={toChartData(stats.conoce)}
          color="#10b981"
          large
        />

        <PerceptionChart data={stats.percepcionPersonas} />
      </section>
    </main>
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
    <article className={large ? "chart-card large" : "chart-card"}>
      <h2>{title}</h2>

      {data.length === 0 ? (
        <p className="empty">Sin datos todavía.</p>
      ) : (
        <div className="vertical-bars">
          {data.map((item) => {
            const height = Math.max((item.value / maxValue) * 220, 10);

            return (
              <div className="vertical-bar-item" key={item.label}>
                <strong>{item.value}</strong>

                <div className="vertical-bar-track">
                  <div
                    className="vertical-bar-fill"
                    style={{
                      height: `${height}px`,
                      background: color,
                    }}
                  />
                </div>

                <span title={item.label}>{shortLabel(item.label)}</span>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}

function PerceptionChart({
  data,
}: {
  data: Record<string, Record<string, number>>;
}) {
  const items = Object.entries(data)
    .map(([person, values]) => ({
      person,
      positiva: values["Positiva"] || 0,
      negativa: values["Negativa"] || 0,
    }))
    .sort((a, b) => b.positiva + b.negativa - (a.positiva + a.negativa));

  const maxValue = Math.max(...items.flatMap((i) => [i.positiva, i.negativa]), 1);

  return (
    <article className="chart-card large">
      <h2>Percepción de figuras públicas</h2>

      {items.length === 0 ? (
        <p className="empty">Sin datos todavía.</p>
      ) : (
        <div className="comparison-chart">
          {items.map((item) => (
            <div className="comparison-row" key={item.person}>
              <div className="comparison-name">{item.person}</div>

              <div className="comparison-bars">
                <div className="comparison-group">
                  <span className="comparison-value">{item.positiva}</span>

                  <div className="comparison-track">
                    <div
                      className="comparison-fill positive"
                      style={{
                        width: `${(item.positiva / maxValue) * 100}%`,
                      }}
                    />
                  </div>

                  <small>Positiva</small>
                </div>

                <div className="comparison-group">
                  <span className="comparison-value">{item.negativa}</span>

                  <div className="comparison-track">
                    <div
                      className="comparison-fill negative"
                      style={{
                        width: `${(item.negativa / maxValue) * 100}%`,
                      }}
                    />
                  </div>

                  <small>Negativa</small>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function toChartData(data: Record<string, number>): ChartItem[] {
  return Object.entries(data)
    .map(([label, value]) => ({
      label: formatLabel(label),
      value,
    }))
    .sort((a, b) => b.value - a.value);
}

function countBy(rows: ResponseRow[], key: string) {
  const result: Record<string, number> = {};

  rows.forEach((row) => {
    const value = row.response_data?.[key];

    if (!value || Array.isArray(value) || typeof value === "object") return;

    const label = formatLabel(String(value));

    result[label] = (result[label] || 0) + 1;
  });

  return result;
}

function countArray(rows: ResponseRow[], key: string) {
  const result: Record<string, number> = {};

  rows.forEach((row) => {
    const values = row.response_data?.[key];

    if (!Array.isArray(values)) return;

    values.forEach((value) => {
      if (!value) return;

      const label = formatLabel(String(value));

      result[label] = (result[label] || 0) + 1;
    });
  });

  return result;
}

function countNested(rows: ResponseRow[], key: string) {
  const result: Record<string, Record<string, number>> = {};

  rows.forEach((row) => {
    const values = row.response_data?.[key];

    if (!values || typeof values !== "object" || Array.isArray(values)) return;

    Object.entries(values).forEach(([person, perception]) => {
      const personLabel = formatLabel(String(person));
      const perceptionLabel = formatLabel(String(perception));

      if (!result[personLabel]) result[personLabel] = {};

      result[personLabel][perceptionLabel] =
        (result[personLabel][perceptionLabel] || 0) + 1;
    });
  });

  return result;
}

function formatNestedObject(value: any) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";

  return Object.entries(value)
    .map(([person, perception]) => `${person}: ${perception}`)
    .join(" | ");
}

function formatCorriente(value: string) {
  const labels: Record<string, string> = {
    equipo_actual: "Equipo del actual alcalde",
    otro_proyecto: "Otro proyecto político",
    otro_cual: "Otro candidato",
    "Voto en Blanco": "Voto en Blanco",
  };

  return labels[value] || value || "";
}

function formatLabel(label: string) {
  const labels: Record<string, string> = {
    equipo_actual: "Equipo del actual alcalde",
    otro_proyecto: "Otro proyecto político",
    otro_cual: "Otro candidato",
    "Voto en Blanco": "Voto en Blanco",
  };

  return labels[label] || label;
}

function shortLabel(label: string) {
  if (label.length <= 15) return label;
  return label.slice(0, 12) + "...";
}