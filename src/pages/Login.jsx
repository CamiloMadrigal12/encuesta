import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const onLogin = async () => {
    setErrorMsg("");

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setErrorMsg("Escribe tu correo y contraseña.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        throw error;
      }

      if (!data.user) {
        throw new Error("No se encontró el usuario.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) {
        throw profileError;
      }

      console.log("PROFILE:", profile);

      const role = profile?.role?.trim();

      if (role === "admin") {
        window.location.href = "/dashboard";
      } else if (role === "metrics") {
        window.location.href = "/dashboard";
      } else if (role === "survey_user") {
        window.location.href = "/survey";
      } else {
        console.log("ROLE RECIBIDO:", role);
        throw new Error("El usuario no tiene un rol válido.");
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido";

      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-card">
        <h1>Encuesta Copacabana</h1>

        <p>Ingresa con tu usuario autorizado</p>

        <input
          type="email"
          placeholder="Correo"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {errorMsg && <div className="error">{errorMsg}</div>}

        <button onClick={onLogin} disabled={loading}>
          {loading ? "Entrando..." : "Entrar"}
        </button>
      </section>
    </main>
  );
}