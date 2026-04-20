import { createClient } from "@supabase/supabase-js";

// Service role key — bypasses RLS, only used server-side, never exposed to frontend
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

export default supabase;
