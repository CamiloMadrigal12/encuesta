import { supabase } from "../lib/supabase";

type Props = {
  title: string;
};

export default function Navbar({ title }: Props) {
  const logout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  return (
    <header className="navbar">
      <div className="navbar-content">
        <h1>{title}</h1>

        <button className="logout-btn" onClick={logout}>
          Cerrar sesión
        </button>
      </div>
    </header>
  );
}