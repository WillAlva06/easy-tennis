// app/empresa/professor/comprar-pacotes.tsx — CORRIGIDO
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
  valor: 7.90,
  descricao: '+10 Convites Extras',
};

export default function ComprarPacotesProfessorScreen() {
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

      const { data: limite } = await supabase
        .from('professor_convites_limite')
        .select('convites_aula_usados, convites_avulsos')
        .eq('professor_id', user?.id)
        .eq('mes', mes)
        .eq('ano', ano)
        .single();

      setSaldo(limite?.convites_avulsos || 0);
    } catch (error) {
      console.error('Erro ao carregar saldo:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleComprar() {
    if (!user) return;

    Alert.alert(
      `Comprar ${PACOTE.descricao}`,
      `Deseja comprar ${PACOTE.quantidade} convites por R$ ${PACOTE.valor.toFixed(2)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            setComprando(true);
            try {
              const { data: paymentData, error: paymentError } = await supabase.functions.invoke(
                'create-payment',
                {
                  body: {
                    usuario_id: user.id,
                    tipo: 'convites',
                    quantidade: PACOTE.quantidade,
                    valor: PACOTE.valor,
                    descricao: PACOTE.descricao,
                  },
                }
              );

              if (paymentError || !paymentData?.payment_url) {
                throw new Error('Erro ao gerar link de pagamento');
              }

              // Abrir link de pagamento
              await Linking.openURL(paymentData.payment_url);

              // Recarregar saldo após 3 segundos
              setTimeout(() => {
                carregarSaldo();
              }, 3000);

              Alert.alert(
                'Pagamento Iniciado',
                'Complete o pagamento no Mercado Pago. Seu saldo será atualizado automaticamente.',
                [{ text: 'OK' }]
              );
            } catch (error: any) {
              Alert.alert('Erro', error.message || 'Erro ao processar compra');
            } finally {
              setComprando(false);
            }
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Comprar Convites" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Comprar Convites" showBack />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* Saldo Atual */}
          <View style={styles.saldoCard}>
            <View style={styles.saldoIcone}>
              <Ionicons name="mail-outline" size={32} color="#6D4AFF" />
            </View>
            <View style={styles.saldoTexto}>
              <Text style={styles.saldoLabel}>Saldo de Convites Avulsos</Text>
              <Text style={styles.saldoValor}>{saldo} convites</Text>
            </View>
          </View>

          {/* Info */}
          <View style={styles.infoCard}>
            <Ionicons name="information-circle-outline" size={20} color="#6D4AFF" />
            <View style={styles.infoTexto}>
              <Text style={styles.infoTitulo}>Como funciona</Text>
              <Text style={styles.infoDesc}>
                Compre convites extras para usar quando seus convites mensais acabarem. Não expiram!
              </Text>
            </View>
          </View>

          {/* Pacote */}
          <View style={styles.pacotesContainer}>
            <Text style={styles.pacotesTitulo}>Compre convites extras</Text>

            <View style={styles.pacoteCard}>
              <View style={styles.pacoteHeader}>
                <View>
                  <Text style={styles.pacoteQuantidade}>+{PACOTE.quantidade}</Text>
                  <Text style={styles.pacoteLabel}>convites</Text>
                </View>
                <View style={styles.pacotePreco}>
                  <Text style={styles.pacoteValor}>R$ {PACOTE.valor.toFixed(2)}</Text>
                </View>
              </View>

              <Text style={styles.pacoteDescricao}>{PACOTE.descricao}</Text>

              <TouchableOpacity
                style={[
                  styles.pacoteBotao,
                  comprando && styles.pacoteBotaoDisabled,
                ]}
                onPress={handleComprar}
                disabled={comprando}
              >
                {comprando ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <Ionicons name="cart-outline" size={16} color="#FFF" />
                    <Text style={styles.pacoteBotaoTexto}>Comprar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* FAQ */}
          <View style={styles.faqContainer}>
            <Text style={styles.faqTitulo}>Dúvidas Frequentes</Text>

            <View style={styles.faqItem}>
              <Text style={styles.faqPergunta}>Os convites expiram?</Text>
              <Text style={styles.faqResposta}>
                Não! Os convites avulsos não expiram e podem ser usados quando quiser.
              </Text>
            </View>

            <View style={styles.faqItem}>
              <Text style={styles.faqPergunta}>Como funciona o pagamento?</Text>
              <Text style={styles.faqResposta}>
                Você será direcionado para o Mercado Pago. Após confirmar o pagamento, seus convites serão adicionados automaticamente.
              </Text>
            </View>

            <View style={styles.faqItem}>
              <Text style={styles.faqPergunta}>Preciso de mais convites?</Text>
              <Text style={styles.faqResposta}>
                Você pode comprar quantas vezes quiser. Não há limite de compras!
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  scrollView: { flex: 1 },
  content: { padding: 16, gap: 20, paddingBottom: 40 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  saldoCard: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 16,
    gap: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  saldoIcone: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(109, 74, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saldoTexto: { flex: 1 },
  saldoLabel: { fontSize: 12, color: '#6B7280', fontWeight: '500' },
  saldoValor: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginTop: 2 },

  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    padding: 14,
    gap: 12,
    alignItems: 'flex-start',
  },
  infoTexto: { flex: 1 },
  infoTitulo: { fontSize: 13, fontWeight: '700', color: '#6D4AFF', marginBottom: 2 },
  infoDesc: { fontSize: 12, color: '#6B7280', lineHeight: 16 },

  pacotesContainer: { gap: 12 },
  pacotesTitulo: { fontSize: 16, fontWeight: '700', color: '#1F2937' },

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
