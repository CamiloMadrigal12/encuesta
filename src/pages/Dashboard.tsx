import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import Encuestadores from "./Encuestadores";
import {
  CANDIDATOS,
  TEMAS_COPACABANA,
  TEMAS_MEJORAR,
  OPCIONES,
  PERSONAS_PERCEPCION,
  VERSION_ENCUESTA,
} from "../data/encuesta";

type ResponseRow = {
  id: string;
  created_at: string;
  response_data: Record<string, any> | null;
};

type Role = "admin" | "metrics";

type Bar = {
  label: string;
  value: number;
};

const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrador",
  metrics: "Métricas",
};

// ---------------------------------------------
// COLORES
// Azul = cantidades. En preguntas de opinión:
// azul = favorable, rojo = desfavorable, gris = neutral.
// ---------------------------------------------
const C = {
  blue: "#2a78d6",
  blueDark: "#1c5cab",
  blueLight: "#86b6ef",
  red: "#e34948",
  redLight: "#f19a99",
  gray: "#b4b3ad",
};

const OPINION_COLORS: Record<string, string> = {
  // Pregunta 4
  "Orgullo y Satisfacción": C.blueDark,
  "Esperanza y Optimismo": C.blue,
  "Tranquilidad y Confianza": C.blueLight,
  "Indiferencia y Costumbre": C.gray,
  "Frustración e Impaciencia": C.red,
  // Pregunta 5
  Positiva: C.blue,
  Negativa: C.red,
  // Pregunta 6
  "Muy cercana y atenta a nuestras necesidades": C.blueDark,
  "Cercana, pero le falta más presencia en el sector": C.blueLight,
  "Lejana e indiferente a nuestro sector": C.red,
  // Pregunta 7
  Aprueba: C.blue,
  Desaprueba: C.red,
  // Pregunta 11
  [OPCIONES.futuro_alcaldia[0]]: C.blue,
  [OPCIONES.futuro_alcaldia[1]]: C.red,
  [OPCIONES.futuro_alcaldia[2]]: C.gray,
};

export default function Dashboard() {
  const [role, setRole] = useState<Role | null>(null);
  const [rows, setRows] = useState<ResponseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [barrio, setBarrio] = useState("");
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [view, setView] = useState<"resultados" | "encuestadores">(
    "resultados"
  );

  // ---------------------------------------------
  // ACCESO: solo admin y metrics
  // ---------------------------------------------
  useEffect(() => {
    const checkAccess = async () => {
      const { data: authData } = await supabase.auth.getUser();

      if (!authData.user) {
        window.location.href = "/";
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .maybeSingle();

      const userRole = profile?.role?.trim().toLowerCase();

      if (userRole === "survey_user") {
        window.location.href = "/survey";
        return;
      }

      if (userRole !== "admin" && userRole !== "metrics") {
        await supabase.auth.signOut();
        window.location.href = "/";
        return;
      }

      setRole(userRole);
    };

    checkAccess();
  }, []);

  // ---------------------------------------------
  // CARGA DE RESPUESTAS + TIEMPO REAL
  // ---------------------------------------------
  const loadResponses = async () => {
    setErrorMsg("");

    // Supabase devuelve máximo 1000 filas por consulta,
    // así que se piden por bloques hasta traerlas todas.
    const pageSize = 1000;
    let from = 0;
    const all: ResponseRow[] = [];

    while (true) {
      const { data, error } = await supabase
        .from("responses")
        .select("id, created_at, response_data")
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);

      if (error) {
        setErrorMsg(
          `No se pudieron cargar las respuestas: ${error.message}`
        );
        setLoading(false);
        return;
      }

      all.push(...(data ?? []));

      if (!data || data.length < pageSize) break;

      from += pageSize;
    }

    // Solo las respuestas de la encuesta de diciembre 2026.
    setRows(
      all.filter((row) => row.response_data?.encuesta === VERSION_ENCUESTA)
    );
    setLastUpdate(new Date());
    setLoading(false);
  };

  useEffect(() => {
    if (!role) return;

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
  }, [role]);

  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  // ---------------------------------------------
  // FILTRO Y CÁLCULOS
  // ---------------------------------------------
  const barriosDisponibles = useMemo(() => {
    const set = new Set<string>();

    rows.forEach((row) => {
      const value = row.response_data?.barrio;
      if (value) set.add(String(value));
    });

    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [rows]);

  const filtered = useMemo(
    () =>
      barrio
        ? rows.filter((row) => row.response_data?.barrio === barrio)
        : rows,
    [rows, barrio]
  );

  const stats = useMemo(() => {
    const total = filtered.length;

    const today = new Date().toDateString();

    const hoy = filtered.filter(
      (row) => new Date(row.created_at).toDateString() === today
    ).length;

    const aprueba = countOrdered(
      filtered,
      "aprueba_alcalde",
      OPCIONES.aprueba_alcalde
    );

    const imagen = countOrdered(
      filtered,
      "imagen_alcalde",
      OPCIONES.imagen_alcalde
    );

    const comentarios = filtered
      .filter(
        (row) =>
          row.response_data?.aprueba_alcalde === "Desaprueba" &&
          String(row.response_data?.aspectos_mejorar ?? "").trim()
      )
      .map((row) => ({
        id: row.id,
        fecha: row.created_at,
        barrio: row.response_data?.barrio ?? "",
        texto: String(row.response_data?.aspectos_mejorar).trim(),
      }));

    const otrosTemas = filtered
      .map((row) => String(row.response_data?.otro_tema ?? "").trim())
      .filter(Boolean);

    const otrosTemasMejorar = filtered
      .map((row) =>
        String(row.response_data?.otro_tema_mejorar ?? "").trim()
      )
      .filter(Boolean);

    return {
      total,
      hoy,
      apruebaPct: pct(valueOf(aprueba, "Aprueba"), total),
      imagenPct: pct(valueOf(imagen, "Positiva"), total),

      porDia: countByDay(filtered, 14),

      edad: countOrdered(filtered, "edad", OPCIONES.edad),
      genero: countOrdered(filtered, "genero", OPCIONES.genero),
      barrios: countSorted(filtered, "barrio"),
      emocion: countOrdered(
        filtered,
        "emocion_copacabana",
        OPCIONES.emocion_copacabana
      ),
      imagen,
      cercania: countOrdered(
        filtered,
        "cercania_alcaldia",
        OPCIONES.cercania_alcaldia
      ),
      aprueba,
      temas: countArraySorted(
        filtered,
        "temas_bien",
        TEMAS_COPACABANA
      ),
      temasMejorar: countArraySorted(
        filtered,
        "temas_mejorar",
        TEMAS_MEJORAR
      ),
      futuro: countOrdered(
        filtered,
        "futuro_alcaldia",
        OPCIONES.futuro_alcaldia
      ),
      personas: countPersonas(filtered),
      candidatos: countSortedWithAll(
        filtered,
        "candidato_alcaldia",
        CANDIDATOS.map((c) => c.name)
      ),
      comentarios,
      otrosTemas,
      otrosTemasMejorar,
    };
  }, [filtered]);

  // ---------------------------------------------
  // EXPORTAR (solo admin)
  // ---------------------------------------------
  const downloadCSV = () => {
    const headers: Array<[string, (row: ResponseRow) => string]> = [
      ["fecha", (r) => formatDateTime(r.created_at)],
      ["edad", (r) => r.response_data?.edad ?? ""],
      ["genero", (r) => r.response_data?.genero ?? ""],
      ["barrio", (r) => r.response_data?.barrio ?? ""],
      [
        "emocion_copacabana",
        (r) => r.response_data?.emocion_copacabana ?? "",
      ],
      ["imagen_alcalde", (r) => r.response_data?.imagen_alcalde ?? ""],
      [
        "cercania_alcaldia",
        (r) => r.response_data?.cercania_alcaldia ?? "",
      ],
      ["aprueba_alcalde", (r) => r.response_data?.aprueba_alcalde ?? ""],
      [
        "aspectos_mejorar",
        (r) => r.response_data?.aspectos_mejorar ?? "",
      ],
      [
        "temas_bien",
        (r) =>
          Array.isArray(r.response_data?.temas_bien)
            ? r.response_data!.temas_bien.join(" | ")
            : "",
      ],
      ["otro_tema", (r) => r.response_data?.otro_tema ?? ""],
      [
        "temas_mejorar",
        (r) =>
          Array.isArray(r.response_data?.temas_mejorar)
            ? r.response_data!.temas_mejorar.join(" | ")
            : "",
      ],
      [
        "otro_tema_mejorar",
        (r) => r.response_data?.otro_tema_mejorar ?? "",
      ],
      ["futuro_alcaldia", (r) => r.response_data?.futuro_alcaldia ?? ""],
      // Pregunta 12: dos columnas por persona.
      ...PERSONAS_PERCEPCION.flatMap(
        (p): Array<[string, (row: ResponseRow) => string]> => [
          [
            `conoce_${slug(p.name)}`,
            (r) => r.response_data?.personas?.[p.name]?.conoce ?? "",
          ],
          [
            `percepcion_${slug(p.name)}`,
            (r) =>
              String(r.response_data?.personas?.[p.name]?.percepcion ?? ""),
          ],
        ]
      ),
      [
        "candidato_alcaldia",
        (r) => r.response_data?.candidato_alcaldia ?? "",
      ],
    ];

    const escape = (value: string) =>
      `"${String(value).replace(/"/g, '""')}"`;

    const lines = [
      headers.map(([name]) => name).join(";"),
      ...filtered.map((row) =>
        headers.map(([, get]) => escape(get(row))).join(";")
      ),
    ];

    // BOM + punto y coma para que Excel en español
    // abra las tildes y las columnas correctamente.
    const blob = new Blob(["﻿" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = barrio
      ? `encuestas-copacabana-${slug(barrio)}.csv`
      : "encuestas-copacabana.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  // ---------------------------------------------
  // RENDER
  // ---------------------------------------------
  if (!role || loading) {
    return (
      <div className="sv-page">
        <p className="sv-loading">Cargando...</p>
      </div>
    );
  }

  const total = stats.total;

  return (
    <div className="sv-page">
      <header className="sv-topbar">
        <div className="sv-topbar-inner db-wide">
          <span className="sv-brand">
            Encuesta Copacabana
            <span className="db-role">{ROLE_LABEL[role]}</span>
          </span>

          <div className="sv-topbar-right">
            {role === "admin" && (
              <button
                type="button"
                className="db-btn"
                onClick={() =>
                  setView(
                    view === "resultados" ? "encuestadores" : "resultados"
                  )
                }
              >
                {view === "resultados" ? "Encuestadores" : "Ver resultados"}
              </button>
            )}

            {role === "admin" && view === "resultados" && (
              <button
                type="button"
                className="db-btn"
                onClick={downloadCSV}
                disabled={total === 0}
              >
                Descargar Excel
              </button>
            )}

            <button
              type="button"
              className="sv-logout"
              onClick={logout}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <main className="db-container">
        {view === "encuestadores" && role === "admin" ? (
          <Encuestadores />
        ) : (
        <>
        {/* ENCABEZADO */}
        <div className="db-head">
          <div>
            <p className="sv-eyebrow">Diciembre de 2026</p>
            <h1>Resultados de la encuesta</h1>
            <p className="sv-lead">
              Se actualiza en tiempo real
              {lastUpdate &&
                ` · última actualización ${lastUpdate.toLocaleTimeString(
                  "es-CO",
                  { hour: "2-digit", minute: "2-digit" }
                )}`}
            </p>
          </div>

          <div className="db-filters">
            <select
              className="sv-select db-select"
              value={barrio}
              onChange={(e) => setBarrio(e.target.value)}
              aria-label="Filtrar por barrio o vereda"
            >
              <option value="">Todos los barrios</option>

              {barriosDisponibles.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="db-btn"
              onClick={loadResponses}
            >
              Actualizar
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="sv-message error">{errorMsg}</div>
        )}

        {/* INDICADORES */}
        <section className="db-kpis">
          <Kpi label="Encuestas" value={formatNumber(total)} />
          <Kpi label="Hoy" value={formatNumber(stats.hoy)} />
          <Kpi
            label="Aprueban al alcalde"
            value={total ? `${stats.apruebaPct}%` : "—"}
            split={total ? stats.apruebaPct : undefined}
            legend={["Aprueba", "Desaprueba"]}
          />
          <Kpi
            label="Imagen positiva"
            value={total ? `${stats.imagenPct}%` : "—"}
            split={total ? stats.imagenPct : undefined}
            legend={["Positiva", "Negativa"]}
          />
        </section>

        {total === 0 ? (
          <p className="db-empty">
            {barrio
              ? "No hay encuestas para este barrio todavía."
              : "Todavía no hay encuestas registradas."}
          </p>
        ) : (
          <>
            <Card title="Encuestas por día" note="Últimos 14 días" wide>
              <DayColumns data={stats.porDia} />
            </Card>

            <div className="db-grid">
              <Card
                title="Intención de voto · Alcaldía"
                number={13}
                wide
              >
                <Bars
                  data={stats.candidatos}
                  total={total}
                  highlightTop
                />
              </Card>

              <Card
                title="Conocimiento y percepción de personas"
                number={12}
                note="Percepción: promedio de 1 a 5 entre quienes conocen a la persona"
                wide
              >
                <PersonasTable data={stats.personas} total={total} />
              </Card>

              <Card
                title="Próximos cuatro años"
                number={11}
                wide
              >
                <Bars data={stats.futuro} total={total} opinion />
              </Card>

              <Card title="Aprobación de la gestión" number={7}>
                <Bars data={stats.aprueba} total={total} opinion />
              </Card>

              <Card title="Imagen del alcalde" number={5}>
                <Bars data={stats.imagen} total={total} opinion />
              </Card>

              <Card title="Emoción frente a Copacabana" number={4}>
                <Bars data={stats.emocion} total={total} opinion />
              </Card>

              <Card title="Cercanía de la Alcaldía" number={6}>
                <Bars data={stats.cercania} total={total} opinion />
              </Card>

              <Card title="Edad" number={1}>
                <Bars data={stats.edad} total={total} />
              </Card>

              <Card title="Género" number={2}>
                <Bars data={stats.genero} total={total} />
              </Card>

              <Card
                title="Temas que van bien"
                number={9}
                note="% de encuestados que eligió cada tema"
                wide
              >
                <Bars data={stats.temas} total={total} highlightTop />

                {stats.otrosTemas.length > 0 && (
                  <p className="db-foot">
                    <strong>“Otro” escrito: </strong>
                    {stats.otrosTemas.join(" · ")}
                  </p>
                )}
              </Card>

              <Card
                title="Temas que deben mejorar"
                number={10}
                note="% de encuestados que eligió cada tema"
                wide
              >
                <Bars
                  data={stats.temasMejorar}
                  total={total}
                  highlightTop
                  tone="red"
                />

                {stats.otrosTemasMejorar.length > 0 && (
                  <p className="db-foot">
                    <strong>“Otro” escrito: </strong>
                    {stats.otrosTemasMejorar.join(" · ")}
                  </p>
                )}
              </Card>

              {!barrio && (
                <Card
                  title="Encuestas por barrio / vereda"
                  number={3}
                  wide
                >
                  <Bars data={stats.barrios} total={total} />
                </Card>
              )}

              <Card
                title="Qué debe mejorar la administración"
                number={8}
                note={`${stats.comentarios.length} respuestas de quienes desaprueban`}
                wide
              >
                {stats.comentarios.length === 0 ? (
                  <p className="db-muted">Sin respuestas todavía.</p>
                ) : (
                  <ul className="db-comments">
                    {stats.comentarios.slice(0, 50).map((c) => (
                      <li key={c.id}>
                        <p>{c.texto}</p>
                        <span>
                          {c.barrio} · {formatDateTime(c.fecha)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </>
        )}
        </>
        )}
      </main>
    </div>
  );
}

// =================================================
// COMPONENTES
// =================================================

function Kpi({
  label,
  value,
  split,
  legend,
}: {
  label: string;
  value: string;
  split?: number;
  legend?: [string, string];
}) {
  return (
    <div className="db-kpi">
      <span>{label}</span>
      <strong>{value}</strong>

      {split !== undefined && legend && (
        <>
          <div
            className="db-split"
            title={`${legend[0]} ${split}% · ${legend[1]} ${100 - split}%`}
          >
            <i style={{ width: `${split}%`, background: C.blue }} />
            <i
              style={{ width: `${100 - split}%`, background: C.red }}
            />
          </div>

          <div className="db-split-legend">
            <em>
              <b style={{ background: C.blue }} />
              {legend[0]}
            </em>
            <em>
              <b style={{ background: C.red }} />
              {legend[1]}
            </em>
          </div>
        </>
      )}
    </div>
  );
}

function Card({
  title,
  number,
  note,
  wide = false,
  children,
}: {
  title: string;
  number?: number;
  note?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <article className={wide ? "db-card wide" : "db-card"}>
      <header className="db-card-head">
        <h2>
          {number !== undefined && (
            <span className="sv-number">
              {String(number).padStart(2, "0")}
            </span>
          )}
          {title}
        </h2>

        {note && <p>{note}</p>}
      </header>

      {children}
    </article>
  );
}

// Barras horizontales: etiqueta, barra y "cantidad · %".
function Bars({
  data,
  total,
  opinion = false,
  highlightTop = false,
  tone = "blue",
}: {
  data: Bar[];
  total: number;
  opinion?: boolean;
  highlightTop?: boolean;
  tone?: "blue" | "red";
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const top = Math.max(...data.map((d) => d.value));

  const colorFor = (d: Bar) => {
    if (opinion) return OPINION_COLORS[d.label] ?? C.gray;
    const strong = tone === "red" ? C.red : C.blue;
    const soft = tone === "red" ? C.redLight : C.blueLight;
    if (highlightTop) {
      return d.value === top && top > 0 ? strong : soft;
    }
    return strong;
  };

  return (
    <div className="db-bars">
      {data.map((d) => {
        const percent = pct(d.value, total);

        return (
          <div
            className="db-bar-row"
            key={d.label}
            title={`${d.label}: ${d.value} (${percent}%)`}
          >
            <span className="db-bar-label">{d.label}</span>

            <span className="db-bar-track">
              <span
                className="db-bar-fill"
                style={{
                  width: `${(d.value / max) * 100}%`,
                  background: colorFor(d),
                }}
              />
            </span>

            <span className="db-bar-value">
              <strong>{percent}%</strong>
              <small>{d.value}</small>
            </span>
          </div>
        );
      })}
    </div>
  );
}

type PersonaStat = {
  name: string;
  conocen: number;
  favorable: number;
  neutral: number;
  desfavorable: number;
  promedio: number | null;
};

// Pregunta 12: % que conoce y reparto de percepción.
function PersonasTable({
  data,
  total,
}: {
  data: PersonaStat[];
  total: number;
}) {
  return (
    <div className="db-people">
      <div className="db-people-row db-people-headrow">
        <span>Persona</span>
        <span>Lo conocen</span>
        <span>Percepción (de quienes lo conocen)</span>
        <span>Prom.</span>
      </div>

      {data.map((p) => {
        const fav = pct(p.favorable, p.conocen);
        const neu = pct(p.neutral, p.conocen);
        const des = p.conocen ? 100 - fav - neu : 0;

        return (
          <div className="db-people-row" key={p.name}>
            <span className="db-bar-label">{p.name}</span>

            <span>
              <strong>{pct(p.conocen, total)}%</strong>{" "}
              <small>{p.conocen}</small>
            </span>

            <span
              className="db-split"
              title={`Favorable ${fav}% · Neutral ${neu}% · Desfavorable ${des}%`}
            >
              <i style={{ width: `${fav}%`, background: C.blue }} />
              <i style={{ width: `${neu}%`, background: C.gray }} />
              <i style={{ width: `${des}%`, background: C.red }} />
            </span>

            <span>
              <strong>
                {p.promedio === null ? "—" : p.promedio.toFixed(1)}
              </strong>
            </span>
          </div>
        );
      })}

      <div className="db-split-legend">
        <em>
          <b style={{ background: C.blue }} />
          Favorable (4-5)
        </em>
        <em>
          <b style={{ background: C.gray }} />
          Neutral (3)
        </em>
        <em>
          <b style={{ background: C.red }} />
          Desfavorable (1-2)
        </em>
      </div>
    </div>
  );
}

function countPersonas(rows: ResponseRow[]): PersonaStat[] {
  return PERSONAS_PERCEPCION.map((p) => {
    let conocen = 0;
    let favorable = 0;
    let neutral = 0;
    let desfavorable = 0;
    let suma = 0;
    let calificados = 0;

    rows.forEach((row) => {
      const r = row.response_data?.personas?.[p.name];
      if (!r || r.conoce !== "Sí") return;

      conocen += 1;
      const v = Number(r.percepcion);
      if (!v) return;

      suma += v;
      calificados += 1;
      if (v >= 4) favorable += 1;
      else if (v === 3) neutral += 1;
      else desfavorable += 1;
    });

    return {
      name: p.name,
      conocen,
      favorable,
      neutral,
      desfavorable,
      promedio: calificados ? suma / calificados : null,
    };
  });
}

// Columnas por día.
function DayColumns({ data }: { data: Bar[] }) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="db-days">
      {data.map((d, i) => (
        <div
          className={i === data.length - 1 ? "db-day today" : "db-day"}
          key={d.label}
          title={`${d.label}: ${d.value} encuestas`}
        >
          <span className="db-day-value">{d.value || ""}</span>

          <span className="db-day-track">
            <span
              className="db-day-fill"
              style={{
                height: d.value ? `${(d.value / max) * 100}%` : "0",
              }}
            />
          </span>

          <span className="db-day-label">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

// =================================================
// CÁLCULOS
// =================================================

function pct(value: number, total: number) {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

function valueOf(data: Bar[], label: string) {
  return data.find((d) => d.label === label)?.value ?? 0;
}

// Cuenta respetando el orden de las opciones de la encuesta.
function countOrdered(
  rows: ResponseRow[],
  key: string,
  options: string[]
): Bar[] {
  const counts = new Map<string, number>(
    options.map((o) => [o, 0])
  );

  rows.forEach((row) => {
    const value = row.response_data?.[key];
    if (!value || typeof value !== "string") return;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  });

  return [...counts].map(([label, value]) => ({ label, value }));
}

// Cuenta y ordena de mayor a menor.
function countSorted(rows: ResponseRow[], key: string): Bar[] {
  const counts = new Map<string, number>();

  rows.forEach((row) => {
    const value = row.response_data?.[key];
    if (!value || typeof value !== "string") return;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  });

  return [...counts]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

// Igual que countSorted, pero incluye las opciones con 0.
function countSortedWithAll(
  rows: ResponseRow[],
  key: string,
  options: string[]
): Bar[] {
  return countOrdered(rows, key, options).sort(
    (a, b) => b.value - a.value
  );
}

// Para preguntas de selección múltiple (arreglos).
function countArraySorted(
  rows: ResponseRow[],
  key: string,
  options: string[]
): Bar[] {
  const counts = new Map<string, number>(
    options.map((o) => [o, 0])
  );

  rows.forEach((row) => {
    const values = row.response_data?.[key];
    if (!Array.isArray(values)) return;

    // Cada encuestado cuenta una sola vez por tema.
    new Set(values).forEach((value) => {
      if (!value) return;
      counts.set(value, (counts.get(value) ?? 0) + 1);
    });
  });

  return [...counts]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function countByDay(rows: ResponseRow[], days: number): Bar[] {
  const result: Array<{ key: string; label: string; value: number }> =
    [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);

    result.push({
      key: d.toDateString(),
      label: d.toLocaleDateString("es-CO", {
        day: "numeric",
        month: "short",
      }),
      value: 0,
    });
  }

  const index = new Map(result.map((r, i) => [r.key, i]));

  rows.forEach((row) => {
    const i = index.get(new Date(row.created_at).toDateString());
    if (i !== undefined) result[i].value += 1;
  });

  return result.map(({ label, value }) => ({ label, value }));
}

function formatNumber(n: number) {
  return n.toLocaleString("es-CO");
}

function formatDateTime(iso: string) {
  if (!iso) return "";

  return new Date(iso).toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function slug(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}