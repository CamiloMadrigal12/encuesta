import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Encuestador = {
  id: string;
  nombre: string;
  usuario: string;
  creado: string;
  encuestas: number;
};

// Pantalla del administrador para crear, ver y eliminar encuestadores.
// Los encuestadores entran con su nombre y la contraseña que se les asigne aquí.
export default function Encuestadores() {
  const [lista, setLista] = useState<Encuestador[]>([]);
  const [cargando, setCargando] = useState(true);
  const [nombre, setNombre] = useState("");
  const [password, setPassword] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipo, setTipo] = useState<"error" | "success">("error");
  // Eliminar pide un segundo clic para confirmar.
  const [confirmando, setConfirmando] = useState<string | null>(null);

  const avisar = (texto: string, t: "error" | "success" = "error") => {
    setTipo(t);
    setMensaje(texto);
  };

  const cargar = async () => {
    const { data, error } = await supabase.rpc("admin_listar_encuestadores");
    if (error) {
      avisar(`No se pudo cargar la lista: ${error.message}`);
    } else {
      setLista((data ?? []) as Encuestador[]);
    }
    setCargando(false);
  };

  useEffect(() => {
    cargar();
  }, []);

  const crear = async () => {
    setMensaje("");

    if (!nombre.trim()) {
      avisar("Escribe el nombre del encuestador.");
      return;
    }

    if (password.length < 6) {
      avisar("La contraseña debe tener mínimo 6 caracteres.");
      return;
    }

    setGuardando(true);

    const { error } = await supabase.rpc("admin_crear_encuestador", {
      p_nombre: nombre.trim(),
      p_password: password,
    });

    setGuardando(false);

    if (error) {
      avisar(error.message);
      return;
    }

    avisar(
      `Encuestador creado. Entra con el nombre “${nombre.trim()}” y la contraseña que asignaste.`,
      "success"
    );
    setNombre("");
    setPassword("");
    cargar();
  };

  const eliminar = async (e: Encuestador) => {
    if (confirmando !== e.id) {
      setConfirmando(e.id);
      return;
    }

    setConfirmando(null);
    const { error } = await supabase.rpc("admin_eliminar_encuestador", {
      p_id: e.id,
    });

    if (error) {
      avisar(error.message);
      return;
    }

    avisar(`Se eliminó a ${e.nombre}. Sus encuestas se conservan.`, "success");
    cargar();
  };

  return (
    <section className="enc-admin">
      <div className="db-head">
        <div>
          <p className="sv-eyebrow">Administración</p>
          <h1>Encuestadores</h1>
          <p className="sv-lead">
            Crea aquí a las personas que van a hacer la encuesta. Entran con
            su nombre y la contraseña que les asignes.
          </p>
        </div>
      </div>

      <article className="db-card wide">
        <header className="db-card-head">
          <h2>Nuevo encuestador</h2>
        </header>

        <div className="enc-form">
          <input
            className="sv-input"
            placeholder="Nombre completo (ej. José Pérez)"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            disabled={guardando}
          />

          <input
            className="sv-input"
            placeholder="Contraseña (mínimo 6 caracteres)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={guardando}
          />

          <button
            type="button"
            className="db-btn enc-crear"
            onClick={crear}
            disabled={guardando}
          >
            {guardando ? "Creando..." : "Crear encuestador"}
          </button>
        </div>

        {mensaje && (
          <div className={`sv-message ${tipo} enc-msg`}>{mensaje}</div>
        )}
      </article>

      <article className="db-card wide">
        <header className="db-card-head">
          <h2>Encuestadores creados</h2>
          <p>{lista.length} en total</p>
        </header>

        {cargando ? (
          <p className="db-muted">Cargando...</p>
        ) : lista.length === 0 ? (
          <p className="db-muted">Todavía no hay encuestadores.</p>
        ) : (
          <div className="enc-list">
            <div className="enc-row enc-headrow">
              <span>Nombre</span>
              <span>Encuestas</span>
              <span />
            </div>

            {lista.map((e) => (
              <div className="enc-row" key={e.id}>
                <span>{e.nombre}</span>
                <span>{e.encuestas}</span>
                <span>
                  <button
                    type="button"
                    className={
                      confirmando === e.id
                        ? "db-btn enc-borrar confirmar"
                        : "db-btn enc-borrar"
                    }
                    onClick={() => eliminar(e)}
                    onBlur={() => setConfirmando(null)}
                  >
                    {confirmando === e.id ? "¿Seguro? Eliminar" : "Eliminar"}
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
