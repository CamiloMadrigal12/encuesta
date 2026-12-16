import { createClient } from "@supabase/supabase-js";

// Si existen variables de entorno se usan; si no, estos valores.
// La anon key es pública por diseño (la protegen las políticas RLS).
// NUNCA pongas aquí la service_role key.
const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://iwcggnwxqpihckgtrcat.supabase.co";

const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml3Y2dnbnd4cXBpaGNrZ3RyY2F0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA5NTQ1OTIsImV4cCI6MjEwNjUzMDU5Mn0.WjXCWtbq6_E36vL_aQFLw38sl3YF_Ry_OrE9JFU1m_4";

export const supabase = createClient(
  supabaseUrl,
  supabaseAnonKey
);