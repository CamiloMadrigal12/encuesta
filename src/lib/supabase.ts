import { createClient } from "@supabase/supabase-js";

// Proyecto de Supabase "Encuesta" (PlaneacionCopa's Org).
// Se deja fijo en el código para que una variable vieja en Vercel
// (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) no lo cambie.
// La anon key es pública por diseño (la protegen las políticas RLS).
// NUNCA pongas aquí la service_role key.
const supabaseUrl = "https://zdawvwewnziojjgnqznf.supabase.co";

const supabaseAnonKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpkYXd2d2V3bnppb2pqZ25xem5mIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMDUxODQsImV4cCI6MjEwMjU4MTE4NH0.v-nS5qPWWQ7XRZthg843bw5JtKaQ3sTWuhcB2BLivfg";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
