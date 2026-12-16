import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const onLogin = async () => {
    setErrorMsg("");

    // El encuestador entra con su nombre, por ejemplo
    // "José Pérez" -> jose.perez@encuesta.local
    // (misma conversión que hace public.usuario_desde_nombre en Supabase).
    const cleanUsername = username
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "");

    if (!cleanUsername || !password) {
      setErrorMsg("Escribe tu nombre y contraseña.");
      return;
    }

    // El usuario escribe, por ejemplo:
    // admin
    //
    // Supabase recibe internamente:
    // admin@encuesta.local
    const internalEmail = `${cleanUsername}@encuesta.local`;

    setLoading(true);

    try {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email: internalEmail,
          password,
        });

      if (error) {
        throw error;
      }

      if (!data.user) {
        throw new Error(
          "No se encontró el usuario."
        );
      }

      const {
        data: profile,
        error: profileError,
      } = await supabase
        .from("profiles")
        .select("id, full_name, email, role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) {
        throw profileError;
      }

      if (!profile) {
        await supabase.auth.signOut();

        throw new Error(
          "El usuario no tiene un perfil configurado."
        );
      }

      const role = profile.role
        ?.trim()
        .toLowerCase();

      if (
        role === "admin" ||
        role === "metrics"
      ) {
        window.location.href = "/dashboard";
        return;
      }

      if (role === "survey_user") {
        window.location.href = "/survey";
        return;
      }

      await supabase.auth.signOut();

      throw new Error(
        "El usuario no tiene un rol válido."
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Error desconocido.";

      const cleanMessage =
        message.toLowerCase();

      if (
        cleanMessage.includes(
          "invalid login credentials"
        )
      ) {
        setErrorMsg(
          "Nombre o contraseña incorrectos."
        );
      } else {
        setErrorMsg(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (
      e.key === "Enter" &&
      !loading
    ) {
      onLogin();
    }
  };

  return (
    <main className="login-page">
      <section className="login-card">
        <h1>Encuesta Copacabana</h1>

        <p>
          Ingresa con tu nombre y contraseña
        </p>

        <input
          type="text"
          placeholder="Nombre (ej. José Pérez)"
          autoComplete="username"
          value={username}
          onChange={(e) =>
            setUsername(e.target.value)
          }
          onKeyDown={handleKeyDown}
          disabled={loading}
        />

        <input
          type="password"
          placeholder="Contraseña"
          autoComplete="current-password"
          value={password}
          onChange={(e) =>
            setPassword(e.target.value)
          }
          onKeyDown={handleKeyDown}
          disabled={loading}
        />

        {errorMsg && (
          <div className="error">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          onClick={onLogin}
          disabled={loading}
        >
          {loading
            ? "Entrando..."
            : "Entrar"}
        </button>
      </section>
    </main>
  );
}