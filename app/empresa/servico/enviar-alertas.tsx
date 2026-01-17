// app/empresa/servico/enviar-alertas.tsx
// Tela para enviar alertas/notificações para clientes

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import AppHeader from '@/components/AppHeader';

export default function EnviarAlertasScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [saldoAlertas, setSaldoAlertas] = useState(0);
  const [isPremium, setIsPremium] = useState(false);
  const [servicoNome, setServicoNome] = useState('');
  
  // Campos do formulário
  const [titulo, setTitulo] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [seguidoresCount, setSeguidoresCount] = useState(0);

  useEffect(() => {
    carregarDados();
  }, []);

  async function carregarDados() {
    try {
      setLoading(true);

      // Carregar perfil
      const { data: profile } = await supabase
        .from('profiles')
        .select('name, plan_type')
        .eq('id', user?.id)
        .single();

      if (profile) {
        setServicoNome(profile.name);
        const premium = profile.plan_type === 'premium';
        setIsPremium(premium);

        if (!premium) {
          Alert.alert(
            'Plano Premium Necessário',
            'Você precisa ser Premium para enviar alertas aos seus clientes.',
            [
              { text: 'OK', onPress: () => router.back() },
              { text: 'Ver Premium', onPress: () => router.push('/premium') }
            ]
          );
          return;
        }
      }

      // Carregar saldo de alertas
      await carregarSaldo();

      // Carregar número de seguidores
      await carregarSeguidores();
    } catch (error) {
      Alert.alert('Erro', 'Não foi possível carregar os dados');
    } finally {
      setLoading(false);
    }
  }

  async function carregarSaldo() {
    try {
      const { data, error } = await supabase.rpc('verificar_saldo_pacotes', {
        p_usuario_id: user?.id,
        p_tipo: 'alertas'
      });

      if (error) throw error;
      setSaldoAlertas(data || 10); // 10 é o saldo mensal padrão para Premium
    } catch (error) {
    }
  }

  async function carregarSeguidores() {
    try {
      // Aqui você deve implementar a lógica de seguidores
      // Por enquanto, vamos simular
      const { count, error } = await supabase
        .from('favoritos')
        .select('*', { count: 'exact', head: true })
        .eq('favorito_id', user?.id);

      if (error) throw error;
      setSeguidoresCount(count || 0);
    } catch (error) {
    }
  }

  async function handleEnviarAlerta() {
    if (!titulo.trim()) {
      Alert.alert('Atenção', 'Digite um título para o alerta');
      return;
    }

    if (!mensagem.trim()) {
      Alert.alert('Atenção', 'Digite uma mensagem para o alerta');
      return;
    }

    if (saldoAlertas <= 0) {
      Alert.alert(
        'Saldo Insuficiente',
        'Você não tem alertas disponíveis. Compre um pacote para continuar.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Comprar', onPress: () => router.push('/empresa/servico/comprar-pacotes') }
        ]
      );
      return;
    }

    if (seguidoresCount === 0) {
      Alert.alert(
        'Sem Seguidores',
        'Você ainda não tem seguidores para enviar alertas. Compartilhe seu perfil para conseguir seguidores!',
        [{ text: 'OK' }]
      );
      return;
    }

    Alert.alert(
      'Confirmar Envio',
      `Enviar alerta para ${seguidoresCount} ${seguidoresCount === 1 ? 'seguidor' : 'seguidores'}?\n\nIsso consumirá 1 alerta do seu saldo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Enviar', onPress: () => processarEnvio() }
      ]
    );
  }

  async function processarEnvio() {
    setEnviando(true);
    try {
      // Buscar IDs dos seguidores
      const { data: seguidores, error: seguidoresError } = await supabase
        .from('favoritos')
        .select('usuario_id')
        .eq('favorito_id', user?.id);

      if (seguidoresError) throw seguidoresError;

      if (!seguidores || seguidores.length === 0) {
        throw new Error('Nenhum seguidor encontrado');
      }

      // Criar notificações para cada seguidor
      const notificacoes = seguidores.map(seg => ({
        user_id: seg.usuario_id,
        tipo: 'alerta_servico',
        titulo: titulo.trim(),
        mensagem: mensagem.trim(),
        remetente_id: user?.id,
        remetente_nome: servicoNome,
        lida: false,
        created_at: new Date().toISOString(),
      }));

      const { error: notifError } = await supabase
        .from('notificacoes')
        .insert(notificacoes);

      if (notifError) throw notifError;

      // Consumir 1 alerta do saldo
      const { error: consumirError } = await supabase.rpc('consumir_pacote', {
        p_usuario_id: user?.id,
        p_tipo: 'alertas',
        p_quantidade: 1
      });

      if (consumirError) throw consumirError;

      Alert.alert(
        'Sucesso!',
        `Alerta enviado para ${seguidores.length} ${seguidores.length === 1 ? 'seguidor' : 'seguidores'}!`,
        [{ text: 'OK', onPress: () => {
          setTitulo('');
          setMensagem('');
          carregarSaldo();
        }}]
      );
    } catch (error) {
      Alert.alert('Erro', 'Não foi possível enviar o alerta. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Carregando..." showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      </View>
    );
  }

  if (!isPremium) {
    return null; // O alerta já foi exibido
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
        <AppHeader title="Enviar Alertas" showBack />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Saldo e Seguidores */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Ionicons name="notifications" size={32} color="#10b981" />
            <Text style={styles.statValue}>{saldoAlertas}</Text>
            <Text style={styles.statLabel}>Alertas disponíveis</Text>
          </View>

          <View style={styles.statCard}>
            <Ionicons name="people" size={32} color="#6366f1" />
            <Text style={styles.statValue}>{seguidoresCount}</Text>
            <Text style={styles.statLabel}>Seguidores</Text>
          </View>
        </View>

        {/* Botão Comprar Mais */}
        {saldoAlertas < 5 && (
          <TouchableOpacity
            style={styles.comprarMaisButton}
            onPress={() => router.push('/empresa/servico/comprar-pacotes')}
          >
            <Ionicons name="cart" size={20} color="#f59e0b" />
            <Text style={styles.comprarMaisText}>Comprar mais alertas</Text>
          </TouchableOpacity>
        )}

        {/* Informações */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={24} color="#10b981" />
          <View style={styles.infoTextContainer}>
            <Text style={styles.infoTitle}>Como funciona?</Text>
            <Text style={styles.infoText}>
              • Envie alertas promocionais para seus seguidores{'\n'}
              • Cada envio consome 1 alerta do seu saldo{'\n'}
              • Plano Premium inclui 10 alertas/mês{'\n'}
              • Compre pacotes extras quando precisar
            </Text>
          </View>
        </View>

        {/* Formulário */}
        <View style={styles.formContainer}>
          <Text style={styles.sectionTitle}>Criar Alerta</Text>

          {/* Título */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Título *</Text>
            <TextInput
              style={styles.input}
              value={titulo}
              onChangeText={setTitulo}
              placeholder="Ex: Promoção de Consultas"
              placeholderTextColor="#9CA3AF"
              maxLength={50}
            />
            <Text style={styles.charCount}>{titulo.length}/50</Text>
          </View>

          {/* Mensagem */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Mensagem *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={mensagem}
              onChangeText={setMensagem}
              placeholder="Digite sua mensagem aqui..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={6}
              textAlignVertical="top"
              maxLength={200}
            />
            <Text style={styles.charCount}>{mensagem.length}/200</Text>
          </View>

          {/* Preview */}
          {(titulo || mensagem) && (
            <View style={styles.previewContainer}>
              <Text style={styles.previewTitle}>Pré-visualização</Text>
              <View style={styles.previewCard}>
                <View style={styles.previewHeader}>
                  <Ionicons name="notifications" size={20} color="#10b981" />
                  <Text style={styles.previewFrom}>De: {servicoNome}</Text>
                </View>
                {titulo && <Text style={styles.previewTitulo}>{titulo}</Text>}
                {mensagem && <Text style={styles.previewMensagem}>{mensagem}</Text>}
              </View>
            </View>
          )}

          {/* Botão Enviar */}
          <TouchableOpacity
            style={[
              styles.enviarButton,
              (!titulo.trim() || !mensagem.trim() || enviando || saldoAlertas <= 0) && styles.enviarButtonDisabled
            ]}
            onPress={handleEnviarAlerta}
            disabled={!titulo.trim() || !mensagem.trim() || enviando || saldoAlertas <= 0}
          >
            {enviando ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="send" size={20} color="#fff" />
                <Text style={styles.enviarButtonText}>
                  Enviar para {seguidoresCount} {seguidoresCount === 1 ? 'seguidor' : 'seguidores'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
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
  statsContainer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 4,
    textAlign: 'center',
  },
  comprarMaisButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF3C7',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 12,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  comprarMaisText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#D97706',
  },
  infoCard: {
    backgroundColor: '#D1FAE5',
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
    color: '#059669',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#047857',
    lineHeight: 20,
  },
  formContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 20,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: '#1F2937',
  },
  textArea: {
    minHeight: 120,
    paddingTop: 14,
  },
  charCount: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'right',
    marginTop: 4,
  },
  previewContainer: {
    marginBottom: 20,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  previewCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  previewFrom: {
    fontSize: 12,
    color: '#6B7280',
  },
  previewTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  previewMensagem: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
  },
  enviarButton: {
    backgroundColor: '#10b981',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 16,
    gap: 8,
  },
  enviarButtonDisabled: {
    backgroundColor: '#D1D5DB',
  },
  enviarButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
