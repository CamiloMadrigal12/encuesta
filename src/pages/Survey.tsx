import { useState } from "react";
import { supabase } from "../lib/supabase";
import { BARRIOS_VEREDAS } from "../data/barrios";

const EQUIPO_ACTUAL = [
  { name: 'Ferney Muñoz Roldán "Fercho"', photo: "/candidates/fercho.jpeg" },
  { name: 'Carlos Gómez Yarce "Cabeto"', photo: "/candidates/cabeto.jpeg" },
  { name: "Jaider Esteban Salazar", photo: "/candidates/jaider.jpeg" },
  { name: "Carolina Díaz González", photo: "/candidates/carolina.jpeg" },
  { name: "Sebastián Gómez Arango", photo: "/candidates/sebastian.jpeg" },
  { name: "Juan David Quintero", photo: "/candidates/quintero.jpeg" },
  { name: "Margarita Muñoz", photo: "/candidates/margarita.jpeg" },
];

const OTRO_PROYECTO = [
  { name: "Aníbal Díaz Montoya", photo: "/candidates/anibal.jpeg" },
  { name: "Didier Rosero", photo: "/candidates/didier.jpeg" },
  { name: 'Hernando Gonzalez "El médico"', photo: "/candidates/medico.jpeg" },
  { name: "Julián Machado", photo: "/candidates/machado.jpeg" },
  { name: "Héctor Monsalve", photo: "/candidates/hector.jpeg" },
  { name: 'Jorge Alzate "Jorgito Nueva Era"', photo: "/candidates/jorge.jpeg" },
  { name: "Diego Echeverri", photo: "/candidates/diego.jpeg" },
  { name: "Óscar Restrepo", photo: "/candidates/oscar.jpeg" },
];

const PUBLIC_FIGURES = [...EQUIPO_ACTUAL, ...OTRO_PROYECTO].map((p) => p.name);

const PRESIDENTIAL = [
  "Iván Cepeda",
  "Paloma Valencia",
  "Abelardo de la Espriella",
  "Sergio Fajardo",
  "Claudia López",
  "Santiago Botero",
  "Otro",
  "Voto en blanco",
];

const INITIAL_FORM = {
  edad: "",
  genero: "",
  barrio: "",
  presidencial: "",
  aprueba_alcalde: "",
  imagen_alcalde: "",
  copacabana: "",
  confianza_alcaldia: "",
  corriente_politica: "",
  candidato_alcaldia: "",
  otro_candidato: "",
  conoce: [] as string[],
  percepcion_personas: {} as Record<string, string>,
};

export default function Survey() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const setValue = (key: string, value: any) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const setCorriente = (value: string) => {
    setForm((prev) => ({
      ...prev,
      corriente_politica: value,
      candidato_alcaldia: "",
      otro_candidato: "",
    }));
  };

  const toggleConoce = (name: string) => {
    setForm((prev) => {
      const exists = prev.conoce.includes(name);

      const conoce = exists
        ? prev.conoce.filter((x) => x !== name)
        : [...prev.conoce, name];

      const percepcion = { ...prev.percepcion_personas };

      if (exists) {
        delete percepcion[name];
      }

      return {
        ...prev,
        conoce,
        percepcion_personas: percepcion,
      };
    });
  };

  const setPercepcion = (name: string, value: string) => {
    setForm((prev) => ({
      ...prev,
      percepcion_personas: {
        ...prev.percepcion_personas,
        [name]: value,
      },
    }));
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage("No se pudo cerrar sesión. Intenta nuevamente.");
      return;
    }

    window.location.href = "/";
  };

  const candidatosDisponibles =
    form.corriente_politica === "equipo_actual"
      ? EQUIPO_ACTUAL
      : form.corriente_politica === "otro_proyecto"
      ? OTRO_PROYECTO
      : [];

  const validate = () => {
    const required = [
      "edad",
      "genero",
      "barrio",
      "presidencial",
      "aprueba_alcalde",
      "imagen_alcalde",
      "copacabana",
      "confianza_alcaldia",
      "corriente_politica",
    ];

    for (const key of required) {
      if (!form[key as keyof typeof form]) return false;
    }

    if (
      ["equipo_actual", "otro_proyecto"].includes(form.corriente_politica) &&
      !form.candidato_alcaldia
    ) {
      return false;
    }

    if (form.corriente_politica === "otro_cual" && !form.otro_candidato.trim()) {
      return false;
    }

    if (form.conoce.length === 0) {
      return false;
    }

    for (const person of form.conoce) {
      if (!form.percepcion_personas[person]) return false;
    }

    return true;
  };

  const submitSurvey = async () => {
    setMessage("");

    if (!validate()) {
      setMessage("Debes responder todas las preguntas obligatorias.");
      return;
    }

    setSaving(true);

    const { data: authData } = await supabase.auth.getUser();

    const { error } = await supabase.from("responses").insert({
      response_data: {
        user_id: authData.user?.id ?? null,
        ...form,
        submitted_at: new Date().toISOString(),
      },
    });

    if (error) {
      setMessage(error.message);
    } else {
      setForm(INITIAL_FORM);
      window.scrollTo({ top: 0, behavior: "smooth" });
      setMessage("Encuesta guardada correctamente. Puedes iniciar una nueva.");
    }

    setSaving(false);
  };

  return (
    <main className="survey-page">
      <div className="survey-topbar">
        <div>
          <h1>Encuesta</h1>
          <p>Formulario de opinión ciudadana</p>
        </div>

        <button type="button" className="action-btn red" onClick={handleLogout}>
          Cerrar sesión
        </button>
      </div>

      <div className="survey-header">
        <h1>Formulario de opinión ciudadana</h1>
        <p>Responde todas las preguntas obligatorias.</p>
      </div>

      <section className="survey-container">
        <Question title="Edad *">
          <Radio name="edad" value="Entre 18 y 35 años" form={form} setValue={setValue} />
          <Radio name="edad" value="Entre 36 y 60 años" form={form} setValue={setValue} />
          <Radio name="edad" value="Más de 60 años" form={form} setValue={setValue} />
        </Question>

        <Question title="Género *">
          <Radio name="genero" value="Femenino" form={form} setValue={setValue} />
          <Radio name="genero" value="Masculino" form={form} setValue={setValue} />
          <Radio name="genero" value="Otro" form={form} setValue={setValue} />
        </Question>

        <Question title="Barrio / Vereda *">
          <select value={form.barrio} onChange={(e) => setValue("barrio", e.target.value)}>
            <option value="">Elige una opción</option>

            {BARRIOS_VEREDAS.map((barrio) => (
              <option key={barrio} value={barrio}>
                {barrio}
              </option>
            ))}
          </select>
        </Question>

        <Question title="1. Se acerca la primera vuelta presidencial, ¿por cuál de los siguientes candidatos votaría? Elija solo uno. *">
          {PRESIDENTIAL.map((item) => (
            <Radio
              key={item}
              name="presidencial"
              value={item}
              form={form}
              setValue={setValue}
            />
          ))}
        </Question>

        <Question title="2. ¿Usted aprueba o desaprueba la forma en como Johnnatan Pineda está administrando el Municipio de Copacabana? *">
          <Radio
            name="aprueba_alcalde"
            value="Aprueba"
            form={form}
            setValue={setValue}
          />

          <Radio
            name="aprueba_alcalde"
            value="Desaprueba"
            form={form}
            setValue={setValue}
          />
        </Question>

        <Question title="3. ¿Qué percepción tiene de la imagen del alcalde Johnnatan Pineda Agudelo? *">
          <Radio
            name="imagen_alcalde"
            value="Positiva"
            form={form}
            setValue={setValue}
          />

          <Radio
            name="imagen_alcalde"
            value="Negativa"
            form={form}
            setValue={setValue}
          />
        </Question>

        <Question title="4. Cree usted que las cosas en Copacabana están... *">
          <Radio
            name="copacabana"
            value="Mejorando"
            form={form}
            setValue={setValue}
          />

          <Radio
            name="copacabana"
            value="Empeorando"
            form={form}
            setValue={setValue}
          />

          <Radio
            name="copacabana"
            value="Siguen igual"
            form={form}
            setValue={setValue}
          />
        </Question>

        <Question title="5. Cree usted que la Alcaldía de Copacabana es una entidad: *">
          <Radio
            name="confianza_alcaldia"
            value="Muy confiable"
            form={form}
            setValue={setValue}
          />

          <Radio
            name="confianza_alcaldia"
            value="Confiable"
            form={form}
            setValue={setValue}
          />

          <Radio
            name="confianza_alcaldia"
            value="Nada confiable"
            form={form}
            setValue={setValue}
          />
        </Question>

        <Question title="6. De los siguientes nombres de la vida pública municipal, ¿a quiénes conoce o ha oído hablar de ellos? *">
          <details className="multi-dropdown">
            <summary>
              {form.conoce.length > 0
                ? `${form.conoce.length} seleccionados`
                : "Seleccionar personas"}
            </summary>

            <div className="dropdown-options">
              {PUBLIC_FIGURES.map((person) => (
                <label key={person} className="option">
                  <input
                    type="checkbox"
                    checked={form.conoce.includes(person)}
                    onChange={() => toggleConoce(person)}
                  />

                  {person}
                </label>
              ))}
            </div>
          </details>
        </Question>

        {form.conoce.length > 0 && (
          <Question title="7. De las personas que indicó conocer o haber oído hablar de ellas en la pregunta anterior, ¿de cuáles tiene una percepción positiva o negativa? *">
            <div className="perception-list">
              {form.conoce.map((person) => (
                <div className="perception-row" key={person}>
                  <strong>{person}</strong>

                  <div className="perception-actions">
                    <label>
                      <input
                        type="radio"
                        name={`percepcion-${person}`}
                        checked={form.percepcion_personas[person] === "Positiva"}
                        onChange={() => setPercepcion(person, "Positiva")}
                      />

                      Positiva
                    </label>

                    <label>
                      <input
                        type="radio"
                        name={`percepcion-${person}`}
                        checked={form.percepcion_personas[person] === "Negativa"}
                        onChange={() => setPercepcion(person, "Negativa")}
                      />

                      Negativa
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </Question>
        )}

        <Question title="8. Si las elecciones para la Alcaldía de Copacabana fueran el próximo mes, usted votaría por... *">
          <label className="option">
            <input
              type="radio"
              name="corriente_politica"
              checked={form.corriente_politica === "equipo_actual"}
              onChange={() => setCorriente("equipo_actual")}
            />

            Un candidato del equipo del actual alcalde Johnnatan Pineda.
          </label>

          <label className="option">
            <input
              type="radio"
              name="corriente_politica"
              checked={form.corriente_politica === "otro_proyecto"}
              onChange={() => setCorriente("otro_proyecto")}
            />

            Un candidato de otro proyecto político.
          </label>

          <label className="option">
            <input
              type="radio"
              name="corriente_politica"
              checked={form.corriente_politica === "otro_cual"}
              onChange={() => setCorriente("otro_cual")}
            />

            Otro, ¿cuál?
          </label>

          {form.corriente_politica === "otro_cual" && (
            <input
              className="text-input"
              placeholder="Escriba el nombre"
              value={form.otro_candidato}
              onChange={(e) => setValue("otro_candidato", e.target.value)}
            />
          )}

          <label className="option">
            <input
              type="radio"
              name="corriente_politica"
              checked={form.corriente_politica === "Voto en Blanco"}
              onChange={() => setCorriente("Voto en Blanco")}
            />

            Voto en Blanco.
          </label>
        </Question>

        {candidatosDisponibles.length > 0 && (
          <Question title="Seleccione el candidato por el cual votaría *">
            <div className="candidate-grid">
              {candidatosDisponibles.map((candidate) => (
                <button
                  type="button"
                  key={candidate.name}
                  className={
                    form.candidato_alcaldia === candidate.name
                      ? "candidate-card selected"
                      : "candidate-card"
                  }
                  onClick={() => setValue("candidato_alcaldia", candidate.name)}
                >
                  <div className="candidate-image-wrapper">
                    <img
                      src={candidate.photo}
                      alt={candidate.name}
                      onError={(e) => {
                        e.currentTarget.src = "/candidates/oscar.jpeg";
                      }}
                    />
                  </div>

                  <div className="candidate-info">
                    <span className="candidate-name">{candidate.name}</span>
                  </div>
                </button>
              ))}
            </div>
          </Question>
        )}

        {message && <div className="survey-message">{message}</div>}

        <button
          className="submit-button"
          onClick={submitSurvey}
          disabled={saving}
        >
          {saving ? "Guardando..." : "Enviar encuesta"}
        </button>
      </section>
    </main>
  );
}

function Question({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="question-card">
      <h2>{title}</h2>
      <div className="question-body">{children}</div>
    </section>
  );
}

function Radio({
  name,
  value,
  form,
  setValue,
}: {
  name: string;
  value: string;
  form: any;
  setValue: (key: string, value: any) => void;
}) {
  return (
    <label className="option">
      <input
        type="radio"
        name={name}
        checked={form[name] === value}
        onChange={() => setValue(name, value)}
      />

      {value}
    </label>
  );
}