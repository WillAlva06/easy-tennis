// app/empresa/academia/comprar-pacotes.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import AppHeader from '@/components/AppHeader';

const PACOTE = {
  id: 'pacote-10',
  quantidade: 10,
  valor: 9.90,
  descricao: '+10 Alertas/Promoções Extras',
};

export default function ComprarPacotesAcademiaScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [saldo, setSaldo] = useState(0);
  const [loading, setLoading] = useState(true);
  const [comprando, setComprando] = useState(false);

  useEffect(() => {
    if (user) {
      carregarSaldo();
    } else {
      setLoading(false);
    }
  }, [user]);

  async function carregarSaldo() {
    try {
      setLoading(true);

      const hoje = new Date();
      const mes = hoje.getMonth() + 1;
      const ano = hoje.getFullYear();

      const inicioMes = new Date();
      inicioMes.setDate(1);
      inicioMes.setHours(0, 0, 0, 0);

      const { count } = await supabase
        .from('promocoes')
        .select('id', { count: 'exact', head: true })
        .eq('empresa_id', user?.id)
        .eq('tipo_empresa', 'academia')
        .gte('created_at', inicioMes.toISOString());

      setSaldo(count || 0);
    } catch (error) {
      console.error('Erro ao carregar saldo:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleComprar() {
    try {
      setComprando(true);

      const { data: paymentData, error: paymentError } = await supabase.functions.invoke('create-payment', {
        body: {
          usuario_id: user?.id,
          tipo: 'academia_alertas',
          quantidade: PACOTE.quantidade,
          valor: PACOTE.valor,
          descricao: PACOTE.descricao,
        },
      });

      if (paymentError) throw paymentError;

      if (paymentData?.payment_url) {
        await Linking.openURL(paymentData.payment_url);
        setTimeout(() => carregarSaldo(), 3000);
      }
    } catch (error: any) {
      console.error('Erro ao processar compra:', error);
      Alert.alert('Erro', error.message || 'Não foi possível processar a compra');
    } finally {
      setComprando(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Comprar Pacotes" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Comprar Pacotes" showBack />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Saldo Atual */}
        <View style={styles.saldoContainer}>
          <View style={styles.saldoCard}>
            <Ionicons name="megaphone" size={24} color="#6D4AFF" />
            <View style={styles.saldoTexto}>
              <Text style={styles.saldoLabel}>Alertas/Promoções Avulsas</Text>
              <Text style={styles.saldoValor}>{saldo}</Text>
            </View>
          </View>
        </View>

        {/* Pacote */}
        <View style={styles.pacoteContainer}>
          <View style={styles.pacoteCard}>
            <View style={styles.pacoteHeader}>
              <View>
                <Text style={styles.pacoteQuantidade}>+{PACOTE.quantidade}</Text>
                <Text style={styles.pacoteLabel}>Alertas</Text>
              </View>
              <View style={styles.pacotePreco}>
                <Text style={styles.pacoteValor}>R$ {PACOTE.valor.toFixed(2)}</Text>
              </View>
            </View>

            <Text style={styles.pacoteDescricao}>{PACOTE.descricao}</Text>

            <TouchableOpacity
              style={[styles.pacoteBotao, comprando && styles.pacoteBotaoDisabled]}
              onPress={handleComprar}
              disabled={comprando}
            >
              {comprando ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <>
                  <Ionicons name="card" size={18} color="#FFF" />
                  <Text style={styles.pacoteBotaoTexto}>Comprar Agora</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* FAQ */}
        <View style={styles.faqContainer}>
          <Text style={styles.faqTitulo}>Dúvidas Frequentes</Text>

          <View style={styles.faqItem}>
            <Text style={styles.faqPergunta}>Como funciona a compra?</Text>
            <Text style={styles.faqResposta}>
              Você será redirecionado para o Mercado Pago para completar o pagamento. Após confirmar, os alertas/promoções serão adicionados à sua conta automaticamente.
            </Text>
          </View>

          <View style={styles.faqItem}>
            <Text style={styles.faqPergunta}>Quanto tempo leva para receber?</Text>
            <Text style={styles.faqResposta}>
              Os alertas/promoções são adicionados instantaneamente após a confirmação do pagamento.
            </Text>
          </View>

          <View style={styles.faqItem}>
            <Text style={styles.faqPergunta}>Posso cancelar a compra?</Text>
            <Text style={styles.faqResposta}>
              Você pode cancelar antes de confirmar o pagamento no Mercado Pago. Após a confirmação, não é possível cancelar.
            </Text>
          </View>

          <View style={styles.faqItem}>
            <Text style={styles.faqPergunta}>Os alertas expiram?</Text>
            <Text style={styles.faqResposta}>
              Não, os alertas/promoções avulsas não expiram. Você pode usá-los quando quiser.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 20,
  },

  saldoContainer: {
    gap: 12,
  },
  saldoCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  saldoTexto: {
    flex: 1,
  },
  saldoLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  saldoValor: {
    fontSize: 20,
    fontWeight: '800',
    color: '#6D4AFF',
    marginTop: 2,
  },

  pacoteContainer: {
    gap: 12,
  },
  pacoteCard: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 12,
  },

  pacoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pacoteQuantidade: { fontSize: 20, fontWeight: '800', color: '#6D4AFF' },
  pacoteLabel: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  pacotePreco: { alignItems: 'flex-end' },
  pacoteValor: { fontSize: 16, fontWeight: '700', color: '#1F2937' },

  pacoteDescricao: { fontSize: 13, color: '#6B7280' },

  pacoteBotao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6D4AFF',
    paddingVertical: 12,
    borderRadius: 10,
  },
  pacoteBotaoDisabled: { opacity: 0.6 },
  pacoteBotaoTexto: { color: '#FFF', fontSize: 14, fontWeight: '700' },

  faqContainer: { gap: 12, marginTop: 8 },
  faqTitulo: { fontSize: 16, fontWeight: '700', color: '#1F2937' },

  faqItem: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  faqPergunta: { fontSize: 13, fontWeight: '700', color: '#1F2937' },
  faqResposta: { fontSize: 12, color: '#6B7280', lineHeight: 16 },
});
