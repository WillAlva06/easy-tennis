// components/UpgradePlanModal.tsx
// ✅ MODAL DE UPGRADE DE PLANO
// - Mostrar opções Mensal/Anual
// - Calcular economia
// - Redirecionar para checkout

import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StripeService } from '../services/StripeService';

interface UpgradePlanModalProps {
  visible: boolean;
  onClose: () => void;
  professorId: string;
  onUpgradeSuccess?: () => void;
}

export const UpgradePlanModal: React.FC<UpgradePlanModalProps> = ({
  visible,
  onClose,
  professorId,
  onUpgradeSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'mensal' | 'anual'>('anual');

  const PRECO_MENSAL = 19.9;
  const PRECO_ANUAL = 179.1; // 25% desconto
  const ECONOMIA = PRECO_MENSAL * 12 - PRECO_ANUAL;

  const handleUpgrade = async () => {
    try {
      setLoading(true);

      // Criar sessão de checkout
      const checkout = await StripeService.createProfessorUpgradeCheckout(
        professorId,
        selectedPeriod
      );

      if (!checkout) {
        Alert.alert('Erro', 'Não foi possível criar a sessão de pagamento');
        return;
      }

      // Aqui você redirecionaria para o Stripe Checkout
      // Por enquanto, apenas mostrar a URL
      console.log('✅ Checkout URL:', checkout.url);
      Alert.alert('Sucesso', 'Redirecionando para pagamento...');

      // Chamar callback de sucesso
      onUpgradeSuccess?.();
      onClose();
    } catch (error) {
      console.error('❌ Erro ao fazer upgrade:', error);
      Alert.alert('Erro', 'Ocorreu um erro ao processar o upgrade');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true}>
      <View style={styles.container}>
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} disabled={loading}>
              <Ionicons name="close" size={28} color="#333" />
            </TouchableOpacity>
            <Text style={styles.title}>Upgrade para Premium</Text>
            <View style={{ width: 28 }} />
          </View>

          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {/* Benefícios */}
            <View style={styles.benefitsSection}>
              <Text style={styles.sectionTitle}>Benefícios do Premium</Text>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#6D4AFF" />
                <View style={styles.benefitText}>
                  <Text style={styles.benefitTitle}>10 Convites de Aula/Mês</Text>
                  <Text style={styles.benefitDesc}>vs 3 no plano free</Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#6D4AFF" />
                <View style={styles.benefitText}>
                  <Text style={styles.benefitTitle}>3 Clínicas/Mês</Text>
                  <Text style={styles.benefitDesc}>vs 1 no plano free</Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#6D4AFF" />
                <View style={styles.benefitText}>
                  <Text style={styles.benefitTitle}>Alunos Ilimitados</Text>
                  <Text style={styles.benefitDesc}>vs 5 no plano free</Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#6D4AFF" />
                <View style={styles.benefitText}>
                  <Text style={styles.benefitTitle}>20% de Comissão</Text>
                  <Text style={styles.benefitDesc}>vs 10% no plano free</Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#6D4AFF" />
                <View style={styles.benefitText}>
                  <Text style={styles.benefitTitle}>Taxa de Saque 1%</Text>
                  <Text style={styles.benefitDesc}>vs 5% no plano free</Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={24} color="#6D4AFF" />
                <View style={styles.benefitText}>
                  <Text style={styles.benefitTitle}>Suporte Prioritário</Text>
                  <Text style={styles.benefitDesc}>Resposta em até 2 horas</Text>
                </View>
              </View>
            </View>

            {/* Planos */}
            <View style={styles.plansSection}>
              <Text style={styles.sectionTitle}>Escolha seu Plano</Text>

              {/* Plano Mensal */}
              <TouchableOpacity
                style={[
                  styles.planCard,
                  selectedPeriod === 'mensal' && styles.planCardSelected,
                ]}
                onPress={() => setSelectedPeriod('mensal')}
                disabled={loading}
              >
                <View style={styles.planHeader}>
                  <Text style={styles.planName}>Mensal</Text>
                  {selectedPeriod === 'mensal' && (
                    <View style={styles.selectedBadge}>
                      <Ionicons name="checkmark" size={16} color="#FFF" />
                    </View>
                  )}
                </View>
                <Text style={styles.planPrice}>R$ {PRECO_MENSAL.toFixed(2)}</Text>
                <Text style={styles.planDescription}>por mês</Text>
                <Text style={styles.planFeature}>Sem compromisso</Text>
              </TouchableOpacity>

              {/* Plano Anual */}
              <TouchableOpacity
                style={[
                  styles.planCard,
                  selectedPeriod === 'anual' && styles.planCardSelected,
                ]}
                onPress={() => setSelectedPeriod('anual')}
                disabled={loading}
              >
                <View style={styles.planHeader}>
                  <Text style={styles.planName}>Anual</Text>
                  <View style={styles.bestValueBadge}>
                    <Text style={styles.bestValueText}>⭐ Melhor Valor</Text>
                  </View>
                  {selectedPeriod === 'anual' && (
                    <View style={styles.selectedBadge}>
                      <Ionicons name="checkmark" size={16} color="#FFF" />
                    </View>
                  )}
                </View>
                <Text style={styles.planPrice}>R$ {PRECO_ANUAL.toFixed(2)}</Text>
                <Text style={styles.planDescription}>por ano</Text>
                <Text style={styles.planFeature}>
                  R$ {(PRECO_ANUAL / 12).toFixed(2)}/mês
                </Text>
                <View style={styles.savingsBadge}>
                  <Text style={styles.savingsText}>
                    💰 Economize R$ {ECONOMIA.toFixed(2)}/ano
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Garantia */}
            <View style={styles.guaranteeSection}>
              <Ionicons name="shield-checkmark" size={32} color="#6D4AFF" />
              <Text style={styles.guaranteeTitle}>Garantia de 7 dias</Text>
              <Text style={styles.guaranteeText}>
                Não gostou? Devolvemos seu dinheiro sem perguntas.
              </Text>
            </View>
          </ScrollView>

          {/* Footer */}
          <LinearGradient
            colors={['transparent', '#FFFFFF']}
            style={styles.footer}
          >
            <TouchableOpacity
              style={[styles.upgradeButton, loading && styles.upgradeButtonDisabled]}
              onPress={handleUpgrade}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="card" size={20} color="#FFF" />
                  <Text style={styles.upgradeButtonText}>
                    Fazer Upgrade por R$ {selectedPeriod === 'mensal' ? PRECO_MENSAL.toFixed(2) : PRECO_ANUAL.toFixed(2)}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={onClose} disabled={loading}>
              <Text style={styles.cancelButton}>Talvez depois</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  content: {
    flex: 1,
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: 50,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  benefitsSection: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginBottom: 16,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  benefitText: {
    marginLeft: 12,
    flex: 1,
  },
  benefitTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  benefitDesc: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  plansSection: {
    marginBottom: 30,
  },
  planCard: {
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    backgroundColor: '#FAFAFA',
  },
  planCardSelected: {
    borderColor: '#6D4AFF',
    backgroundColor: '#F5F1FF',
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  planName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
  },
  selectedBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6D4AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bestValueBadge: {
    backgroundColor: '#FFE5B4',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  bestValueText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FF8C00',
  },
  planPrice: {
    fontSize: 24,
    fontWeight: '700',
    color: '#6D4AFF',
    marginBottom: 2,
  },
  planDescription: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  planFeature: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  savingsBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 8,
  },
  savingsText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E7D32',
  },
  guaranteeSection: {
    alignItems: 'center',
    paddingVertical: 20,
    marginBottom: 20,
    backgroundColor: '#F5F1FF',
    borderRadius: 12,
  },
  guaranteeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333',
    marginTop: 8,
  },
  guaranteeText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 20,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  upgradeButton: {
    flexDirection: 'row',
    backgroundColor: '#6D4AFF',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  upgradeButtonDisabled: {
    opacity: 0.6,
  },
  upgradeButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
  cancelButton: {
    color: '#999',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 8,
  },
});
