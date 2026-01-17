// lib/supabase.ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://qnnhdtrmzxwpbokintbv.supabase.co";
const supabaseKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFubmhkdHJtenh3cGJva2ludGJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ0NDY2NjgsImV4cCI6MjA4MDAyMjY2OH0.HCKlyUs09WNBSjxy2UqBBIUgJyY4wRidajC1Tg0C1bw";

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
