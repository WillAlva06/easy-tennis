// components/StripeConnectOnboarding.tsx
// ✅ Componente para onboarding do Stripe Connect (conta bancária)

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  ScrollView,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StripeService } from '../services/StripeService';
import { useAuth } from '../context/AuthContext';

interface StripeConnectOnboardingProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

export const StripeConnectOnboarding: React.FC<StripeConnectOnboardingProps> = ({
  onSuccess,
  onCancel,
}) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'info' | 'onboarding' | 'success'>('info');
  const [onboardingUrl, setOnboardingUrl] = useState<string | null>(null);

  const steps = [
    {
      icon: 'document-text',
      title: 'Informações Pessoais',
      description: 'Você será redirecionado para o Stripe para verificação',
    },
    {
      icon: 'card',
      title: 'Dados Bancários',
      description: 'Adicione sua conta bancária para receber saques',
    },
    {
      icon: 'checkmark-circle',
      title: 'Verificação',
      description: 'Aguarde a aprovação do Stripe (geralmente 24-48h)',
    },
  ];

  async function handleStartOnboarding() {
    if (!user) {
      Alert.alert('Erro', 'Usuário não autenticado');
      return;
    }

    try {
      setLoading(true);

      // Obter link de onboarding do Stripe Connect
      const url = await StripeService.getConnectOnboardingLink(user.id);

      if (!url) {
        Alert.alert('Erro', 'Não foi possível gerar o link de onboarding');
        return;
      }

      setOnboardingUrl(url);
      setStep('onboarding');

      // Abrir link no navegador
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      }
    } catch (error) {
      console.error('❌ Erro ao iniciar onboarding:', error);
      Alert.alert('Erro', 'Não foi possível iniciar o onboarding');
    } finally {
      setLoading(false);
    }
  }

  function handleSuccess() {
    setStep('success');
    setTimeout(() => {
      onSuccess?.();
    }, 2000);
  }

  if (step === 'success') {
    return (
      <View style={styles.successContainer}>
        <LinearGradient
          colors={['#10B981', '#059669']}
          style={styles.successGradient}
        >
          <Ionicons name="checkmark-circle" size={80} color="#FFF" />
          <Text style={styles.successTitle}>Conta Configurada!</Text>
          <Text style={styles.successMessage}>
            Sua conta bancária foi conectada com sucesso. Você agora pode receber saques!
          </Text>
        </LinearGradient>
      </View>
    );
  }

  if (step === 'onboarding') {
    return (
      <View style={styles.onboardingContainer}>
        <LinearGradient
          colors={['#6D4AFF', '#5A3DD9']}
          style={styles.onboardingGradient}
        >
          <Ionicons name="open-outline" size={48} color="#FFF" />
          <Text style={styles.onboardingTitle}>Completar Onboarding</Text>
          <Text style={styles.onboardingMessage}>
            Você foi redirecionado para o Stripe. Preencha os dados solicitados para conectar sua conta bancária.
          </Text>

          <TouchableOpacity
            style={styles.confirmButton}
            onPress={handleSuccess}
          >
            <Text style={styles.confirmButtonText}>
              ✅ Já completei o onboarding
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={onCancel}
          >
            <Text style={styles.cancelButtonText}>Cancelar</Text>
          </TouchableOpacity>
        </LinearGradient>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Conectar Conta Bancária</Text>
        <Text style={styles.headerSubtitle}>
          Receba seus ganhos diretamente na sua conta
        </Text>
      </View>

      {/* Steps */}
      <View style={styles.stepsContainer}>
        {steps.map((stepItem, index) => (
          <View key={index} style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>{index + 1}</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>{stepItem.title}</Text>
              <Text style={styles.stepDescription}>{stepItem.description}</Text>
            </View>
            <Ionicons name={stepItem.icon as any} size={24} color="#6D4AFF" />
          </View>
        ))}
      </View>

      {/* Benefits */}
      <View style={styles.benefitsSection}>
        <Text style={styles.benefitsTitle}>Benefícios</Text>
        <View style={styles.benefitsList}>
          {[
            'Receba saques automáticos',
            'Sem taxas de transferência',
            'Saques a partir de R$ 20',
            'Transferência em até 2 dias úteis',
          ].map((benefit, index) => (
            <View key={index} style={styles.benefitItem}>
              <Ionicons name="checkmark" size={20} color="#10B981" />
              <Text style={styles.benefitText}>{benefit}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Info Box */}
      <View style={styles.infoBox}>
        <Ionicons name="information-circle" size={20} color="#0066CC" />
        <Text style={styles.infoText}>
          Você será redirecionado para o Stripe para completar a verificação. O processo leva cerca de 5 minutos.
        </Text>
      </View>

      {/* Botão Principal */}
      <TouchableOpacity
        style={styles.mainButton}
        onPress={handleStartOnboarding}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFF" size="small" />
        ) : (
          <>
            <Ionicons name="link" size={18} color="#FFF" />
            <Text style={styles.mainButtonText}>Conectar Conta Bancária</Text>
          </>
        )}
      </TouchableOpacity>

      {/* Botão Cancelar */}
      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={onCancel}
        disabled={loading}
      >
        <Text style={styles.secondaryButtonText}>Fazer Depois</Text>
      </TouchableOpacity>

      {/* Security Info */}
      <View style={styles.securitySection}>
        <Ionicons name="shield-checkmark" size={16} color="#999" />
        <Text style={styles.securityText}>
          Seus dados são protegidos pelo Stripe, líder em segurança de pagamentos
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
  stepsContainer: {
    gap: 12,
    marginBottom: 24,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#6D4AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumberText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 14,
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  stepDescription: {
    fontSize: 12,
    color: '#999',
  },
  benefitsSection: {
    marginBottom: 24,
  },
  benefitsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
  },
  benefitsList: {
    gap: 10,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  benefitText: {
    fontSize: 13,
    color: '#555',
    flex: 1,
  },
  infoBox: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#E3F2FD',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  infoText: {
    fontSize: 12,
    color: '#0066CC',
    flex: 1,
  },
  mainButton: {
    backgroundColor: '#6D4AFF',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  mainButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  secondaryButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  securitySection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  securityText: {
    color: '#999',
    fontSize: 12,
    textAlign: 'center',
  },
  onboardingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  onboardingGradient: {
    width: '90%',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  onboardingTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
    marginTop: 12,
    marginBottom: 8,
  },
  onboardingMessage: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    marginBottom: 20,
  },
  confirmButton: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginBottom: 12,
    width: '100%',
    alignItems: 'center',
  },
  confirmButtonText: {
    color: '#6D4AFF',
    fontSize: 14,
    fontWeight: '700',
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: '100%',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successGradient: {
    width: '90%',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFF',
    marginTop: 16,
    marginBottom: 8,
  },
  successMessage: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
  },
});
