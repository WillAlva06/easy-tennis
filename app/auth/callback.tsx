import { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';

export default function AuthCallback() {
  const router = useRouter();
  const params = useLocalSearchParams();

  useEffect(() => {
    handleCallback();
  }, []);

  async function handleCallback() {
    try {
      const { access_token, refresh_token, type } = params;

      if (access_token && refresh_token) {
        // Seta a sessão com os tokens do OAuth
        const { error } = await supabase.auth.setSession({
          access_token: access_token as string,
          refresh_token: refresh_token as string,
        });

        if (error) throw error;

        // Redireciona - o AuthContext vai cuidar do resto
        router.replace('/');
      } else if (type === 'recovery') {
        // Link de recuperação de senha
        router.replace('/auth/reset-password');
      } else {
        throw new Error('Tokens não encontrados na URL');
      }
    } catch (error: any) {
      console.error('Erro no callback OAuth:', error);
      alert('Erro ao finalizar login: ' + error.message);
      router.replace('/auth/login');
    }
  }

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#6D4AFF" />
      <Text style={styles.text}>Finalizando login...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  text: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
});
