import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { supabase } from "../lib/supabase";
import { BARRIOS_VEREDAS } from "../data/barrios";
import {
  TEMAS_COPACABANA,
  TEMAS_MEJORAR,
  CANDIDATOS,
  PERSONAS_PERCEPCION,
  ESCALA_PERCEPCION,
  PHOTO_EXTENSIONS,
  OPCIONES,
  VERSION_ENCUESTA,
} from "../data/encuesta";

// Pregunta 12: por cada persona, si la conoce y su percepción (1 a 5).
type Conoce = "Sí" | "No";
type PersonaRespuesta = { conoce: Conoce | ""; percepcion: number | null };
type PersonasState = Record<string, PersonaRespuesta>;

const emptyPersonas = (): PersonasState =>
  Object.fromEntries(
    PERSONAS_PERCEPCION.map((p) => [
      p.name,
      { conoce: "", percepcion: null },
    ])
  );

// Una persona está completa si dijo que no la conoce,
// o si la conoce y ya calificó su percepción.
const personaCompleta = (r?: PersonaRespuesta) =>
  !!r &&
  (r.conoce === "No" || (r.conoce === "Sí" && r.percepcion !== null));

const INITIAL_FORM = {
  edad: "",
  genero: "",
  barrio: "",

  emocion_copacabana: "",
  imagen_alcalde: "",
  cercania_alcaldia: "",
  aprueba_alcalde: "",

  aspectos_mejorar: "",

  temas_bien: [] as string[],
  otro_tema: "",

  temas_mejorar: [] as string[],
  otro_tema_mejorar: "",

  futuro_alcaldia: "",
  personas: emptyPersonas(),
  candidato_alcaldia: "",
};

type FormState = typeof INITIAL_FORM;

type SetValue = <K extends keyof FormState>(
  key: K,
  value: FormState[K]
) => void;

type MessageType = "error" | "success";

type TopicKey = "temas_bien" | "temas_mejorar";

export default function Survey() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState<MessageType>("error");
  const [checkingAccess, setCheckingAccess] = useState(true);

  // Solo los encuestadores (survey_user) pueden usar la encuesta.
  // Admin y métricas se envían al dashboard; sin sesión, al login.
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

      const role = profile?.role?.trim().toLowerCase();

      if (role === "admin" || role === "metrics") {
        window.location.href = "/dashboard";
        return;
      }

      if (role !== "survey_user") {
        await supabase.auth.signOut();
        window.location.href = "/";
        return;
      }

      setCheckingAccess(false);
    };

    checkAccess();
  }, []);

  const showMessage = (
    text: string,
    type: MessageType = "error"
  ) => {
    setMessageType(type);
    setMessage(text);
  };

  const setValue: SetValue = (key, value) => {
    setForm((prev) => {
      const next = {
        ...prev,
        [key]: value,
      };

      // Si cambia la pregunta 7 a algo distinto de Desaprueba,
      // eliminamos lo escrito previamente en la pregunta 8.
      if (key === "aprueba_alcalde" && value !== "Desaprueba") {
        next.aspectos_mejorar = "";
      }

      return next;
    });
  };

  // Preguntas 9 y 10 (selección múltiple de temas).
  // Cada lista tiene su propio campo "Otro".
  const OTRO_FIELD = {
    temas_bien: "otro_tema",
    temas_mejorar: "otro_tema_mejorar",
  } as const;

  const toggleTema = (field: TopicKey, tema: string) => {
    setForm((prev) => {
      const lista = prev[field];
      const seleccionado = lista.includes(tema);

      const nuevaLista = seleccionado
        ? lista.filter((item) => item !== tema)
        : [...lista, tema];

      const otroField = OTRO_FIELD[field];

      return {
        ...prev,
        [field]: nuevaLista,

        // Si desmarca "Otro", limpiar el texto.
        [otroField]:
          tema === "Otro" && seleccionado ? "" : prev[otroField],
      };
    });
  };

  const setConoce = (name: string, conoce: Conoce) => {
    setForm((prev) => ({
      ...prev,
      personas: {
        ...prev.personas,
        [name]: {
          conoce,
          // Si no la conoce, no se pregunta la percepción.
          percepcion:
            conoce === "Sí" ? prev.personas[name]?.percepcion ?? null : null,
        },
      },
    }));
  };

  const setPercepcion = (name: string, percepcion: number) => {
    setForm((prev) => ({
      ...prev,
      personas: {
        ...prev.personas,
        [name]: { conoce: "Sí", percepcion },
      },
    }));
  };

  const personasCompletas = PERSONAS_PERCEPCION.filter((p) =>
    personaCompleta(form.personas[p.name])
  ).length;

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      showMessage("No se pudo cerrar sesión. Intenta nuevamente.");
      return;
    }

    window.location.href = "/";
  };

  // Progreso: cuenta las preguntas visibles que ya están respondidas.
  const desaprueba = form.aprueba_alcalde === "Desaprueba";

  const progressChecks = [
    !!form.edad,
    !!form.genero,
    !!form.barrio,
    !!form.emocion_copacabana,
    !!form.imagen_alcalde,
    !!form.cercania_alcaldia,
    !!form.aprueba_alcalde,
    ...(desaprueba ? [!!form.aspectos_mejorar.trim()] : []),
    form.temas_bien.length >= 3 &&
      (!form.temas_bien.includes("Otro") ||
        !!form.otro_tema.trim()),
    form.temas_mejorar.length >= 3 &&
      (!form.temas_mejorar.includes("Otro") ||
        !!form.otro_tema_mejorar.trim()),
    !!form.futuro_alcaldia,
    personasCompletas === PERSONAS_PERCEPCION.length,
    !!form.candidato_alcaldia,
  ];

  const answered = progressChecks.filter(Boolean).length;
  const total = progressChecks.length;
  const progress = Math.round((answered / total) * 100);

  const validate = (): string | null => {
    const required: Array<keyof FormState> = [
      "edad",
      "genero",
      "barrio",
      "emocion_copacabana",
      "imagen_alcalde",
      "cercania_alcaldia",
      "aprueba_alcalde",
      "futuro_alcaldia",
      "candidato_alcaldia",
    ];

    for (const key of required) {
      if (!form[key]) {
        return "Debes responder todas las preguntas obligatorias.";
      }
    }

    // PREGUNTA 8:
    // Solo es obligatoria cuando en la 7 eligió Desaprueba.
    if (
      form.aprueba_alcalde === "Desaprueba" &&
      !form.aspectos_mejorar.trim()
    ) {
      return "Debes responder la pregunta 8 porque seleccionaste “Desaprueba” en la pregunta 7.";
    }

    // PREGUNTA 9:
    // Mínimo 3 opciones.
    if (form.temas_bien.length < 3) {
      return "En la pregunta 9 debes seleccionar mínimo 3 respuestas.";
    }

    // Si selecciona Otro, debe escribir cuál.
    if (
      form.temas_bien.includes("Otro") &&
      !form.otro_tema.trim()
    ) {
      return "Escribe cuál es el otro tema seleccionado en la pregunta 9.";
    }

    // PREGUNTA 10:
    // Mínimo 3 opciones.
    if (form.temas_mejorar.length < 3) {
      return "En la pregunta 10 debes seleccionar mínimo 3 respuestas.";
    }

    if (
      form.temas_mejorar.includes("Otro") &&
      !form.otro_tema_mejorar.trim()
    ) {
      return "Escribe cuál es el otro tema seleccionado en la pregunta 10.";
    }

    // PREGUNTA 12:
    // Cada persona: ¿la conoce? y, si la conoce, su percepción.
    for (const persona of PERSONAS_PERCEPCION) {
      const r = form.personas[persona.name];

      if (!r?.conoce) {
        return `En la pregunta 12 falta indicar si conoce a ${persona.name}.`;
      }

      if (!personaCompleta(r)) {
        return `En la pregunta 12 falta la percepción de ${persona.name}.`;
      }
    }

    return null;
  };

  const submitSurvey = async () => {
    setMessage("");

    const validationError = validate();

    if (validationError) {
      showMessage(validationError);
      return;
    }

    setSaving(true);

    try {
      const {
        data: authData,
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authData.user) {
        showMessage(
          "Tu sesión no está activa. Inicia sesión nuevamente antes de guardar la encuesta."
        );
        return;
      }

      const responseData = {
        ...form,

        // Si no desaprueba, no guardamos contenido de la 8.
        aspectos_mejorar:
          form.aprueba_alcalde === "Desaprueba"
            ? form.aspectos_mejorar.trim()
            : "",

        otro_tema:
          form.temas_bien.includes("Otro")
            ? form.otro_tema.trim()
            : "",

        otro_tema_mejorar:
          form.temas_mejorar.includes("Otro")
            ? form.otro_tema_mejorar.trim()
            : "",

        // Pregunta 12: { "Nombre": { conoce: "Sí" | "No", percepcion: 1-5 | null } }
        personas: Object.fromEntries(
          PERSONAS_PERCEPCION.map((p) => {
            const r = form.personas[p.name];
            return [
              p.name,
              {
                conoce: r.conoce,
                percepcion: r.conoce === "Sí" ? r.percepcion : null,
              },
            ];
          })
        ),

        encuesta: VERSION_ENCUESTA,
        submitted_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("responses")
        .insert({
          user_id: authData.user.id,
          response_data: responseData,
        });

      if (error) {
        showMessage(
          `No se pudo guardar la encuesta: ${error.message}`
        );
        return;
      }

      setForm({ ...INITIAL_FORM, personas: emptyPersonas() });

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      showMessage(
        "Encuesta guardada correctamente. Puedes iniciar una nueva.",
        "success"
      );
    } finally {
      setSaving(false);
    }
  };

  if (checkingAccess) {
    return (
      <div className="sv-page">
        <p className="sv-loading">Cargando...</p>
      </div>
    );
  }

  return (
    <div className="sv-page">
      {/* BARRA SUPERIOR */}
      <header className="sv-topbar">
        <div className="sv-topbar-inner">
          <span className="sv-brand">Encuesta Copacabana</span>

          <div className="sv-topbar-right">
            <span className="sv-counter">
              {answered} de {total}
            </span>

            <button
              type="button"
              className="sv-logout"
              onClick={handleLogout}
            >
              Cerrar sesión
            </button>
          </div>
        </div>

        <div
          className="sv-progress"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="sv-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>

      <main className="sv-container">
        {/* ENCABEZADO */}
        <div className="sv-intro">
          <p className="sv-eyebrow">Diciembre de 2026</p>
          <h1>Encuesta de opinión ciudadana</h1>
          <p className="sv-lead">
            Todas las preguntas son obligatorias.
          </p>
        </div>

        {message && messageType === "success" && (
          <div className="sv-message success">
            {message}
          </div>
        )}

        {/* PREGUNTA 1 */}
        <Question number={1} title="Edad">
          <RadioGroup
            name="edad"
            options={OPCIONES.edad}
            form={form}
            setValue={setValue}
          />
        </Question>

        {/* PREGUNTA 2 */}
        <Question number={2} title="Género">
          <RadioGroup
            name="genero"
            options={OPCIONES.genero}
            form={form}
            setValue={setValue}
          />
        </Question>

        {/* PREGUNTA 3 */}
        <Question number={3} title="Barrio / Vereda">
          <select
            className="sv-select"
            value={form.barrio}
            onChange={(e) =>
              setValue("barrio", e.target.value)
            }
          >
            <option value="">Elige una opción</option>

            {BARRIOS_VEREDAS.map((barrio) => (
              <option key={barrio} value={barrio}>
                {barrio}
              </option>
            ))}
          </select>
        </Question>

        {/* PREGUNTA 4 */}
        <Question
          number={4}
          title="Cuando usted piensa en cómo va Copacabana hoy bajo la actual Administración Municipal, ¿cuál de estas emociones describe mejor lo que usted siente?"
        >
          <RadioGroup
            name="emocion_copacabana"
            options={OPCIONES.emocion_copacabana}
            form={form}
            setValue={setValue}
          />
        </Question>

        {/* PREGUNTA 5 */}
        <Question
          number={5}
          title="¿Qué percepción tiene de la imagen del alcalde Johnnatan Pineda Agudelo?"
        >
          <RadioGroup
            name="imagen_alcalde"
            options={OPCIONES.imagen_alcalde}
            form={form}
            setValue={setValue}
          />
        </Question>

        {/* PREGUNTA 6 */}
        <Question
          number={6}
          title="En su barrio o vereda, ¿siente usted que la Alcaldía es una administración cercana que escucha a la gente, o una administración lejana y desconectada de sus problemas?"
        >
          <RadioGroup
            name="cercania_alcaldia"
            options={OPCIONES.cercania_alcaldia}
            form={form}
            setValue={setValue}
          />
        </Question>

        {/* PREGUNTA 7 */}
        <Question
          number={7}
          title="¿Usted aprueba o desaprueba la forma en como Johnnatan Pineda está administrando el Municipio de Copacabana?"
        >
          <RadioGroup
            name="aprueba_alcalde"
            options={OPCIONES.aprueba_alcalde}
            form={form}
            setValue={setValue}
          />
        </Question>

        {/* PREGUNTA 8 */}
        {/* SOLO aparece si pregunta 7 = Desaprueba */}
        {desaprueba && (
          <Question
            number={8}
            title="Si su respuesta fue Desaprueba, ¿qué aspectos cree usted que la administración debe mejorar?"
          >
            <textarea
              className="sv-input sv-textarea"
              rows={4}
              placeholder="Escriba su respuesta"
              value={form.aspectos_mejorar}
              onChange={(e) =>
                setValue("aspectos_mejorar", e.target.value)
              }
            />
          </Question>
        )}

        {/* PREGUNTA 9 */}
        <TopicQuestion
          number={9}
          title="¿Cuáles temas considera usted que van bien en Copacabana? Seleccione mínimo 3."
          field="temas_bien"
          otroField="otro_tema"
          options={TEMAS_COPACABANA}
          form={form}
          toggleTema={toggleTema}
          setValue={setValue}
        />

        {/* PREGUNTA 10 */}
        <TopicQuestion
          number={10}
          title="¿Cuáles temas considera usted que deben mejorar en Copacabana? Seleccione mínimo 3."
          field="temas_mejorar"
          otroField="otro_tema_mejorar"
          options={TEMAS_MEJORAR}
          form={form}
          toggleTema={toggleTema}
          setValue={setValue}
        />

        {/* PREGUNTA 11 */}
        <Question
          number={11}
          title="Pensando en los próximos cuatro años para Copacabana, ¿con cuál de estas frases se identifica más su sentir?"
        >
          <RadioGroup
            name="futuro_alcaldia"
            options={OPCIONES.futuro_alcaldia}
            form={form}
            setValue={setValue}
          />
        </Question>

        {/* PREGUNTA 12 */}
        {/* Por cada persona: foto, ¿lo conoce? y, si lo conoce, percepción 1 a 5 */}
        <Question
          number={12}
          title="De las siguientes personas que le voy a mencionar, ¿a quiénes conoce usted y cuál es su opinión sobre ellos en una escala de 1 a 5, donde 5 es Muy favorable y 1 es Muy desfavorable?"
          hint={`${personasCompletas} de ${PERSONAS_PERCEPCION.length} personas respondidas`}
          hintOk={personasCompletas === PERSONAS_PERCEPCION.length}
        >
          <div className="sv-people">
            {PERSONAS_PERCEPCION.map((persona) => {
              const r = form.personas[persona.name];
              const done = personaCompleta(r);

              return (
                <div
                  key={persona.name}
                  className={done ? "sv-person done" : "sv-person"}
                >
                  <div className="sv-person-head">
                    <Avatar
                      name={persona.name}
                      photo={persona.photo}
                      size="small"
                    />

                    <div className="sv-person-info">
                      <span className="sv-person-name">
                        {persona.name}
                      </span>

                      <span className="sv-person-label">
                        ¿Lo conoce?
                      </span>

                      <div className="sv-segment">
                        {(["Sí", "No"] as Conoce[]).map((opcion) => (
                          <button
                            type="button"
                            key={opcion}
                            className={
                              r?.conoce === opcion
                                ? "sv-seg-btn selected"
                                : "sv-seg-btn"
                            }
                            aria-pressed={r?.conoce === opcion}
                            onClick={() =>
                              setConoce(persona.name, opcion)
                            }
                          >
                            {opcion}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {r?.conoce === "Sí" && (
                    <div className="sv-person-rating">
                      <span className="sv-person-label">
                        ¿Qué percepción tiene de esta persona?
                      </span>

                      <div className="sv-scale">
                        {ESCALA_PERCEPCION.map((nivel) => {
                          const selected =
                            r.percepcion === nivel.value;

                          return (
                            <button
                              type="button"
                              key={nivel.value}
                              className={
                                selected
                                  ? `sv-scale-btn selected s${nivel.value}`
                                  : `sv-scale-btn s${nivel.value}`
                              }
                              aria-pressed={selected}
                              onClick={() =>
                                setPercepcion(persona.name, nivel.value)
                              }
                            >
                              <strong>{nivel.value}</strong>
                              <small>{nivel.label}</small>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Question>

        {/* PREGUNTA 13 */}
        <Question
          number={13}
          title="Si las elecciones para la Alcaldía de Copacabana fueran el próximo mes, ¿por cuál de los siguientes candidatos votaría? Elija uno."
        >
          <div className="sv-candidates">
            {CANDIDATOS.map((candidate) => {
              const selected =
                form.candidato_alcaldia === candidate.name;

              return (
                <button
                  type="button"
                  key={candidate.name}
                  className={
                    selected
                      ? "sv-candidate selected"
                      : "sv-candidate"
                  }
                  onClick={() =>
                    setValue("candidato_alcaldia", candidate.name)
                  }
                  aria-pressed={selected}
                >
                  <Avatar
                    name={candidate.name}
                    photo={candidate.photo}
                  />

                  <span className="sv-candidate-name">
                    {candidate.name}
                  </span>
                </button>
              );
            })}
          </div>
        </Question>

        {/* ENVÍO */}
        <div className="sv-footer">
          {message && messageType === "error" && (
            <div className="sv-message error">
              {message}
            </div>
          )}

          <button
            type="button"
            className="sv-submit"
            onClick={submitSurvey}
            disabled={saving}
          >
            {saving ? "Guardando..." : "Enviar encuesta"}
          </button>
        </div>
      </main>
    </div>
  );
}

function Question({
  number,
  title,
  hint,
  hintOk,
  children,
}: {
  number: number;
  title: string;
  hint?: string;
  hintOk?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="sv-question">
      <div className="sv-question-head">
        <span className="sv-number">
          {String(number).padStart(2, "0")}
        </span>

        <h2>{title}</h2>
      </div>

      {hint && (
        <p className={hintOk ? "sv-hint ok" : "sv-hint"}>
          {hint}
        </p>
      )}

      <div className="sv-question-body">{children}</div>
    </section>
  );
}

function TopicQuestion({
  number,
  title,
  field,
  otroField,
  options,
  form,
  toggleTema,
  setValue,
}: {
  number: number;
  title: string;
  field: TopicKey;
  otroField: "otro_tema" | "otro_tema_mejorar";
  options: string[];
  form: FormState;
  toggleTema: (field: TopicKey, tema: string) => void;
  setValue: SetValue;
}) {
  const seleccionadas = form[field];

  return (
    <Question
      number={number}
      title={title}
      hint={`${seleccionadas.length} seleccionadas · mínimo 3`}
      hintOk={seleccionadas.length >= 3}
    >
      <div className="sv-options sv-options-grid">
        {options.map((tema) => {
          const checked = seleccionadas.includes(tema);

          return (
            <label
              key={tema}
              className={checked ? "sv-option checked" : "sv-option"}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleTema(field, tema)}
              />

              <span className="sv-control checkbox" />

              <span className="sv-option-text">
                {tema === "Otro" ? "Otro (escríbalo)" : tema}
              </span>
            </label>
          );
        })}
      </div>

      {seleccionadas.includes("Otro") && (
        <input
          className="sv-input sv-other"
          placeholder="Escriba el otro tema"
          value={form[otroField]}
          onChange={(e) => setValue(otroField, e.target.value)}
        />
      )}
    </Question>
  );
}

type RadioKey =
  | "edad"
  | "genero"
  | "emocion_copacabana"
  | "imagen_alcalde"
  | "cercania_alcaldia"
  | "aprueba_alcalde"
  | "futuro_alcaldia";

function RadioGroup({
  name,
  options,
  form,
  setValue,
}: {
  name: RadioKey;
  options: string[];
  form: FormState;
  setValue: SetValue;
}) {
  return (
    <div className="sv-options">
      {options.map((value) => {
        const checked = form[name] === value;

        return (
          <label
            key={value}
            className={checked ? "sv-option checked" : "sv-option"}
          >
            <input
              type="radio"
              name={name}
              checked={checked}
              onChange={() => setValue(name, value)}
            />

            <span className="sv-control radio" />

            <span className="sv-option-text">{value}</span>
          </label>
        );
      })}
    </div>
  );
}

function Avatar({
  name,
  photo,
  size = "large",
}: {
  name: string;
  photo: string;
  size?: "large" | "small";
}) {
  const sizeClass = size === "small" ? " sv-avatar-small" : "";

  // Índice de la extensión que se está probando.
  const [attempt, setAttempt] = useState(0);

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  if (!photo || attempt >= PHOTO_EXTENSIONS.length) {
    return (
      <span className={`sv-avatar sv-avatar-initials${sizeClass}`}>
        {initials}
      </span>
    );
  }

  // encodeURIComponent permite nombres con espacios o tildes.
  const src = `/candidates/${encodeURIComponent(photo)}${PHOTO_EXTENSIONS[attempt]}`;

  return (
    <span className={`sv-avatar${sizeClass}`}>
      <img
        key={src}
        src={src}
        alt={name}
        onError={() => setAttempt((prev) => prev + 1)}
      />
    </span>
  );
}