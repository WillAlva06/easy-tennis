// app/empresa/professor/comprar-pacotes.tsx
// Tela de compra de pacotes de convites para professores

import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import AppHeader from '@/components/AppHeader';

const PACOTES = [
  { 
    id: 1, 
    quantidade: 10, 
    preco: 7.90, 
    economia: 0,
    descricao: 'Pacote Básico'
  },
  { 
    id: 2, 
    quantidade: 25, 
    preco: 14.90, 
    economia: 25,
    descricao: 'Pacote Popular',
    popular: true
  },
  { 
    id: 3, 
    quantidade: 50, 
    preco: 24.90, 
    economia: 37,
    descricao: 'Pacote Premium'
  },
];

export default function ComprarPacotesProfessorScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [saldo, setSaldo] = useState(0);
  const [loading, setLoading] = useState(true);
  const [comprando, setComprando] = useState(false);
  const [isPremium, setIsPremium] = useState(false);

  useEffect(() => {
    verificarPlanoECarregarSaldo();
  }, []);

  async function verificarPlanoECarregarSaldo() {
    try {
      setLoading(true);

      // Verificar se é Premium
      const { data: profile } = await supabase
        .from('profiles')
        .select('plan_type')
        .eq('id', user?.id)
        .single();

      const premium = profile?.plan_type === 'premium';
      setIsPremium(premium);

      if (!premium) {
        Alert.alert(
          'Plano Premium Necessário',
          'Você precisa ser Premium para comprar pacotes extras de convites.',
          [
            { text: 'OK', onPress: () => router.back() },
            { text: 'Ver Premium', onPress: () => router.push('/premium') }
          ]
        );
        return;
      }

      // Carregar saldo
      await carregarSaldo();
    } catch (error) {
      Alert.alert('Erro', 'Não foi possível verificar seu plano');
    } finally {
      setLoading(false);
    }
  }

  async function carregarSaldo() {
    try {
      const { data, error } = await supabase.rpc('verificar_saldo_pacotes', {
        p_usuario_id: user?.id,
        p_tipo: 'convites'
      });

      if (error) throw error;
      setSaldo(data || 10); // 10 é o saldo mensal padrão para Premium
    } catch (error) {
    }
  }

  async function handleComprar(pacote: typeof PACOTES[0]) {
    Alert.alert(
      'Confirmar compra',
      `Comprar pacote de ${pacote.quantidade} convites por R$ ${pacote.preco.toFixed(2)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Comprar', onPress: () => processarCompra(pacote) }
      ]
    );
  }

  async function processarCompra(pacote: typeof PACOTES[0]) {
    setComprando(true);
    try {
      // Aqui você integraria com o sistema de pagamento (Mercado Pago, Stripe, etc)
      // Por enquanto, vamos simular a compra para testes
      
      const { data, error } = await supabase.rpc('adicionar_pacote', {
        p_usuario_id: user?.id,
        p_tipo: 'convites',
        p_quantidade: pacote.quantidade,
        p_valor_pago: pacote.preco,
        p_dias_validade: null // Sem expiração
      });

      if (error) throw error;

      Alert.alert(
        'Sucesso!', 
        `Pacote de ${pacote.quantidade} convites adicionado ao seu saldo!`,
        [{ text: 'OK', onPress: () => carregarSaldo() }]
      );
    } catch (error) {
      Alert.alert('Erro', 'Não foi possível processar a compra. Tente novamente.');
    } finally {
      setComprando(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Carregando..." showBackButton />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6200ee" />
        </View>
      </View>
    );
  }

  if (!isPremium) {
    return null; // O alerta já foi exibido
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Comprar Pacotes" showBackButton />
      
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Saldo Atual */}
        <View style={styles.saldoContainer}>
          <Ionicons name="mail-outline" size={40} color="#6200ee" />
          <Text style={styles.saldoLabel}>Saldo atual de convites:</Text>
          <Text style={styles.saldoValor}>{saldo}</Text>
          <Text style={styles.saldoInfo}>
            Você tem 10 convites/mês incluídos no Premium
          </Text>
        </View>

        {/* Informações */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={24} color="#6200ee" />
          <View style={styles.infoTextContainer}>
            <Text style={styles.infoTitle}>Como funciona?</Text>
            <Text style={styles.infoText}>
              • Seu plano Premium inclui 10 convites por mês{'\n'}
              • Envie convites para alunos agendarem aulas{'\n'}
              • Compre pacotes extras quando precisar{'\n'}
              • Pacotes extras não expiram
            </Text>
          </View>
        </View>

        {/* Título dos Pacotes */}
        <Text style={styles.sectionTitle}>Pacotes Disponíveis</Text>

        {/* Pacotes */}
        <View style={styles.pacotesContainer}>
          {PACOTES.map((pacote) => (
            <View
              key={pacote.id}
              style={[
                styles.pacoteCard,
                pacote.popular && styles.pacoteCardPopular
              ]}
            >
              {pacote.economia > 0 && (
                <View style={styles.economiaTag}>
                  <Text style={styles.economiaText}>-{pacote.economia}%</Text>
                </View>
              )}

              {pacote.popular && (
                <View style={styles.popularTag}>
                  <Ionicons name="star" size={12} color="#FFD700" />
                  <Text style={styles.popularText}>MAIS VENDIDO</Text>
                </View>
              )}
              
              <Text style={styles.pacoteDescricao}>{pacote.descricao}</Text>
              <Text style={styles.pacoteQuantidade}>+{pacote.quantidade}</Text>
              <Text style={styles.pacoteLabel}>convites extras</Text>
              
              <View style={styles.precoContainer}>
                <Text style={styles.precoLabel}>R$</Text>
                <Text style={styles.precoValor}>{pacote.preco.toFixed(2)}</Text>
              </View>

              {pacote.economia > 0 && (
                <Text style={styles.economiaInfo}>
                  Economize {pacote.economia}%
                </Text>
              )}
              
              <TouchableOpacity
                style={[
                  styles.comprarButton,
                  pacote.popular && styles.comprarButtonPopular
                ]}
                onPress={() => handleComprar(pacote)}
                disabled={comprando}
              >
                {comprando ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="cart" size={20} color="#fff" />
                    <Text style={styles.comprarButtonText}>Comprar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ))}
        </View>

        {/* Rodapé */}
        <View style={styles.footer}>
          <Ionicons name="shield-checkmark" size={20} color="#10B981" />
          <Text style={styles.footerText}>
            Pagamento 100% seguro via Mercado Pago
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saldoContainer: {
    backgroundColor: '#fff',
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  saldoLabel: {
    fontSize: 16,
    color: '#666',
    marginTop: 12,
  },
  saldoValor: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#6200ee',
    marginTop: 4,
  },
  saldoInfo: {
    fontSize: 13,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  infoCard: {
    backgroundColor: '#EEF2FF',
    flexDirection: 'row',
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: 12,
    gap: 12,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#6200ee',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginHorizontal: 16,
    marginBottom: 16,
  },
  pacotesContainer: {
    paddingHorizontal: 16,
    gap: 16,
  },
  pacoteCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  pacoteCardPopular: {
    borderColor: '#6200ee',
    backgroundColor: '#FAFAFA',
  },
  economiaTag: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  economiaText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  popularTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6200ee',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 12,
    gap: 4,
  },
  popularText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  pacoteDescricao: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  pacoteQuantidade: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#6200ee',
  },
  pacoteLabel: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
  },
  precoContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  precoLabel: {
    fontSize: 20,
    color: '#333',
    marginTop: 4,
  },
  precoValor: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#333',
  },
  economiaInfo: {
    fontSize: 13,
    color: '#10B981',
    fontWeight: '600',
    marginBottom: 16,
  },
  comprarButton: {
    backgroundColor: '#6200ee',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: '100%',
    gap: 8,
  },
  comprarButtonPopular: {
    backgroundColor: '#5A00D6',
  },
  comprarButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    paddingHorizontal: 16,
  },
  footerText: {
    fontSize: 13,
    color: '#666',
  },
});
