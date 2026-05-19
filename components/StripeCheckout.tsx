// components/StripeCheckout.tsx
// ✅ Componente de Checkout do Stripe para upgrade de plano

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StripeService } from '../services/StripeService';
import { useAuth } from '../context/AuthContext';

interface StripeCheckoutProps {
  onSuccess?: () => void;
  onCancel?: () => void;
  planType?: 'mensal' | 'anual';
}

export const StripeCheckout: React.FC<StripeCheckoutProps> = ({
  onSuccess,
  onCancel,
  planType = 'mensal',
}) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'mensal' | 'anual'>(planType);

  const plans = {
    mensal: {
      name: 'Plano Mensal',
      price: 19.90,
      priceFormatted: 'R$ 19,90',
      period: '/mês',
      features: [
        '10 convites de aula por mês',
        '3 convites de clínica por mês',
        'Alunos ilimitados',
        'Comissão de 20%',
        'Taxa de saque de 1%',
        'Suporte prioritário',
      ],
    },
    anual: {
      name: 'Plano Anual',
      price: 179.90,
      priceFormatted: 'R$ 179,90',
      period: '/ano',
      savings: '25% de desconto',
      monthlyEquivalent: 'R$ 14,99/mês',
      features: [
        '120 convites de aula por ano',
        '36 convites de clínica por ano',
        'Alunos ilimitados',
        'Comissão de 20%',
        'Taxa de saque de 1%',
        'Suporte prioritário',
        '✨ Economize R$ 59,00',
      ],
    },
  };

  const currentPlan = plans[selectedPlan];

  async function handleCheckout() {
    if (!user) {
      Alert.alert('Erro', 'Usuário não autenticado');
      return;
    }

    try {
      setLoading(true);

      // Criar sessão de checkout no Stripe
      const checkoutUrl = await StripeService.createProfessorUpgradeCheckout(
        user.id,
        selectedPlan
      );

      if (!checkoutUrl) {
        Alert.alert('Erro', 'Não foi possível criar a sessão de pagamento');
        return;
      }

      // Aqui você abriria o URL do Stripe em um WebView ou navegador
      // Para este exemplo, simulamos o sucesso
      Alert.alert(
        'Pagamento',
        `Redirecionando para Stripe...\n\nPlano: ${currentPlan.name}\nValor: ${currentPlan.priceFormatted}`,
        [
          {
            text: 'Simular Sucesso',
            onPress: async () => {
              // Simular sucesso do pagamento
              await StripeService.handleCheckoutCompleted(user.id);
              Alert.alert('✅ Sucesso!', 'Seu plano foi atualizado com sucesso!');
              onSuccess?.();
            },
          },
          {
            text: 'Cancelar',
            onPress: () => {
              setLoading(false);
            },
            style: 'cancel',
          },
        ]
      );
    } catch (error) {
      console.error('❌ Erro ao processar checkout:', error);
      Alert.alert('Erro', 'Não foi possível processar o pagamento');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Escolha seu Plano</Text>
        <Text style={styles.headerSubtitle}>
          Desbloqueie todos os recursos premium
        </Text>
      </View>

      {/* Plan Selector */}
      <View style={styles.planSelector}>
        <TouchableOpacity
          style={[
            styles.planTab,
            selectedPlan === 'mensal' && styles.planTabActive,
          ]}
          onPress={() => setSelectedPlan('mensal')}
        >
          <Text
            style={[
              styles.planTabText,
              selectedPlan === 'mensal' && styles.planTabTextActive,
            ]}
          >
            Mensal
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.planTab,
            selectedPlan === 'anual' && styles.planTabActive,
          ]}
          onPress={() => setSelectedPlan('anual')}
        >
          <Text
            style={[
              styles.planTabText,
              selectedPlan === 'anual' && styles.planTabTextActive,
            ]}
          >
            Anual
          </Text>
        </TouchableOpacity>
      </View>

      {/* Plan Card */}
      <LinearGradient
        colors={['#6D4AFF', '#5A3DD9']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.planCard}
      >
        {/* Badge de Economia */}
        {selectedPlan === 'anual' && 'savings' in currentPlan && (
          <View style={styles.savingsBadge}>
            <Ionicons name="star" size={14} color="#FFF" />
            <Text style={styles.savingsText}>{(currentPlan as any).savings}</Text>
          </View>
        )}

        {/* Preço */}
        <View style={styles.priceSection}>
          <Text style={styles.priceValue}>{currentPlan.priceFormatted}</Text>
          <Text style={styles.pricePeriod}>{currentPlan.period}</Text>
        </View>

        {/* Equivalente Mensal */}
        {selectedPlan === 'anual' && 'monthlyEquivalent' in currentPlan && (
          <Text style={styles.monthlyEquivalent}>
            {(currentPlan as any).monthlyEquivalent}
          </Text>
        )}

        {/* Features */}
        <View style={styles.featuresSection}>
          {currentPlan.features.map((feature, index) => (
            <View key={index} style={styles.featureItem}>
              <Ionicons
                name={
                  feature.includes('✨') ? ('star' as any) : ('checkmark-circle' as any)
                }
                size={16}
                color="#FFF"
              />
              <Text style={styles.featureText}>{feature}</Text>
            </View>
          ))}
        </View>

        {/* Botão de Checkout */}
        <TouchableOpacity
          style={styles.checkoutButton}
          onPress={handleCheckout}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#6D4AFF" size="small" />
          ) : (
            <>
              <Ionicons name="card" size={18} color="#6D4AFF" />
              <Text style={styles.checkoutButtonText}>
                Fazer Upgrade Agora
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* Garantia */}
        <View style={styles.guaranteeSection}>
          <Ionicons name="shield-checkmark" size={14} color="#FFF" />
          <Text style={styles.guaranteeText}>
            Garantia de 7 dias: dinheiro de volta
          </Text>
        </View>
      </LinearGradient>

      {/* Botão Cancelar */}
      <TouchableOpacity
        style={styles.cancelButton}
        onPress={onCancel}
        disabled={loading}
      >
        <Text style={styles.cancelButtonText}>Cancelar</Text>
      </TouchableOpacity>

      {/* Informações de Segurança */}
      <View style={styles.securityInfo}>
        <Ionicons name="lock-closed" size={16} color="#999" />
        <Text style={styles.securityText}>
          Pagamentos seguros processados pelo Stripe
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  header: {
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  planSelector: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
    backgroundColor: '#E0E0E0',
    borderRadius: 12,
    padding: 4,
  },
  planTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  planTabActive: {
    backgroundColor: '#FFF',
  },
  planTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
  },
  planTabTextActive: {
    color: '#6D4AFF',
  },
  planCard: {
    borderRadius: 20,
    padding: 24,
    marginBottom: 16,
  },
  savingsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 16,
  },
  savingsText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  priceSection: {
    marginBottom: 8,
  },
  priceValue: {
    fontSize: 36,
    fontWeight: '700',
    color: '#FFF',
  },
  pricePeriod: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 4,
  },
  monthlyEquivalent: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: 16,
  },
  featuresSection: {
    gap: 12,
    marginBottom: 20,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  checkoutButton: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  checkoutButtonText: {
    color: '#6D4AFF',
    fontSize: 16,
    fontWeight: '700',
  },
  guaranteeSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  guaranteeText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  securityInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  securityText: {
    color: '#999',
    fontSize: 12,
  },
});
