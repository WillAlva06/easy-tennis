// lib/supabase.ts
// ✅ VERSÃO FINAL - Com AsyncStorage para persistência de sessão

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://qnnhdtrmzxwpbokintbv.supabase.co";
const supabaseKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFubmhkdHJtenh3cGJva2ludGJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ0NDY2NjgsImV4cCI6MjA4MDAyMjY2OH0.HCKlyUs09WNBSjxy2UqBBIUgJyY4wRidajC1Tg0C1bw";

// ✅ CORRIGIDO: Adicionar AsyncStorage para persistência de sessão
export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    // ✅ NOVO: Usar AsyncStorage para persistir a sessão entre reinicios
    storage: AsyncStorage,
    // ✅ NOVO: Renovar token automaticamente quando expirar
    autoRefreshToken: true,
    // ✅ NOVO: Manter a sessão persistida no dispositivo
    persistSession: true,
    // ✅ NOVO: Não detectar sessão na URL (React Native não usa URLs)
    detectSessionInUrl: false,
    // ✅ MANTIDO: Flow type PKCE para segurança
    flowType: 'pkce',
  },
});
