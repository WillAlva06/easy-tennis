// services/biometricService.ts
// ✅ VERSÃO CORRIGIDA — Face ID agora funciona!
//
// FIX: Adicionar setSession() após refreshSession()
// Antes: refreshSession() retornava tokens mas NÃO aplicava a sessão
// Depois: setSession() aplica a sessão ao Supabase client

import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';

// Apenas a flag de habilitação fica no SecureStore (dado sensível de configuração)
const BIOMETRIC_ENABLED_KEY = 'biometric_enabled';

// Chave onde o Supabase salva a sessão no AsyncStorage
// Formato: sb-{PROJECT_REF}-auth-token
const SUPABASE_SESSION_KEY = 'sb-qnnhdtrmzxwpbokintbv-auth-token';

export const BiometricService = {
  // Verifica se o dispositivo suporta biometria
  async isAvailable(): Promise<boolean> {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    return compatible && enrolled;
  },

  // Verifica se o usuário habilitou biometria
  async isEnabled(): Promise<boolean> {
    const enabled = await SecureStore.getItemAsync(BIOMETRIC_ENABLED_KEY);
    return enabled === 'true';
  },

  // Habilita biometria — apenas salva a flag, não precisa dos tokens
  // (o Supabase já mantém os tokens atualizados no AsyncStorage)
  async enable(): Promise<boolean> {
    try {
      await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, 'true');
      console.log('✅ Biometria habilitada');
      return true;
    } catch (error) {
      console.error('❌ Erro ao habilitar biometria:', error);
      return false;
    }
  },

  // disable() — chamado pelo AuthContext no logout e quando refresh falha
  // NÃO apaga a flag de biometria habilitada: o usuário quer continuar usando Face ID
  // na próxima vez que abrir o app. Apenas limpa dados sensíveis se houver.
  async disable(): Promise<void> {
    // Na arquitetura atual não há tokens para limpar (ficam no AsyncStorage do Supabase)
    // A flag BIOMETRIC_ENABLED_KEY é preservada intencionalmente
    console.log('⚠️ disable() chamado — flag de biometria mantida para próximo login');
  },

  // disableCompletely() — usar apenas quando o usuário explicitamente desabilitar
  // biometria nas configurações do app
  async disableCompletely(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(BIOMETRIC_ENABLED_KEY);
      console.log('🗑️ Biometria completamente desabilitada');
    } catch (error) {
      console.error('❌ Erro ao desabilitar biometria:', error);
    }
  },

  // Lê o refresh token diretamente do AsyncStorage do Supabase
  async getRefreshTokenFromSupabase(): Promise<string | null> {
    try {
      const raw = await AsyncStorage.getItem(SUPABASE_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.refresh_token ?? null;
    } catch (error) {
      console.error('❌ Erro ao ler sessão do AsyncStorage:', error);
      return null;
    }
  },

  // ✅ FLUXO DEFINITIVO: authenticate()
  // 1. Biometria → 2. Lê refresh_token do AsyncStorage (sempre atualizado pelo Supabase)
  // 3. refreshSession → 4. setSession → retorna tokens
  async authenticate(): Promise<{ accessToken: string; refreshToken: string } | null> {
    try {
      // 1. Pedir biometria ao usuário
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Autentique para fazer login',
        cancelLabel: 'Cancelar',
        disableDeviceFallback: false,
      });

      if (!result.success) {
        console.log('⚠️ Biometria cancelada ou falhou');
        return null;
      }

      // 2. Ler refresh token do AsyncStorage do Supabase (fonte sempre atualizada)
      const refreshToken = await this.getRefreshTokenFromSupabase();

      if (!refreshToken) {
        console.log('⚠️ Refresh token não encontrado no AsyncStorage');
        await this.disable();
        return null;
      }

      // 3. Renovar sessão via refreshSession
      console.log('🔄 Renovando sessão via refreshSession...');
      const { data, error } = await supabase.auth.refreshSession({
        refresh_token: refreshToken,
      });

      if (error || !data.session) {
        console.log('❌ Refresh falhou:', error?.message);
        await this.disable();
        return null;
      }

      // ✅ FIX: Aplicar a sessão ao Supabase client
      // refreshSession() retorna os tokens mas NÃO aplica a sessão automaticamente
      // É necessário chamar setSession() para que getSession() retorne a sessão
      console.log('🔐 Aplicando sessão ao Supabase client...');
      const { error: setError } = await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });

      if (setError) {
        console.error('❌ Erro ao aplicar sessão:', setError.message);
        await this.disable();
        return null;
      }

      console.log('✅ Sessão restaurada via biometria');

      return {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
      };

    } catch (error: any) {
      console.error('❌ Erro na autenticação biométrica:', error);
      return null;
    }
  },

  // Retorna o tipo de biometria disponível
  async getBiometricType(): Promise<string> {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      return 'Face ID';
    } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      return 'Touch ID / Digital';
    } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      return 'Íris';
    }

    return 'Biometria';
  },

  // updateTokens: não precisa mais salvar tokens (Supabase cuida disso)
  // Mantido por compatibilidade com chamadas existentes no AuthContext
  async updateTokens(_accessToken: string, _refreshToken: string): Promise<boolean> {
    // Não faz nada — o Supabase já atualiza o AsyncStorage automaticamente
    // via autoRefreshToken: true no supabase.ts
    return true;
  },
};
