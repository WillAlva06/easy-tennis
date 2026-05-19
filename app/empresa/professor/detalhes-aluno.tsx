import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  ScrollView,
  Image,
  TextInput,
  Linking,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/AuthContext';
import AppHeader from '../../../components/AppHeader';

interface Aluno {
  id: string;
  name: string;
  username?: string;
  foto_url?: string;
  email?: string;
  telefone?: string;
  plan_type?: 'free' | 'premium';
}

interface PlanoAluno {
  id: string;
  nome: string;
  aulas_por_mes: number;
  valor: number;
  tipo_cobranca: 'creditos' | 'fixo';
}

export default function DetalhesAlunoScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const { alunoId } = useLocalSearchParams();
  
  const [loading, setLoading] = useState(true);
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [planoAluno, setPlanoAluno] = useState<PlanoAluno | null>(null);
  const [planos, setPlanos] = useState<PlanoAluno[]>([]);
  const [tipoCobrancaSelecionado, setTipoCobrancaSelecionado] = useState<'creditos' | 'fixo'>('creditos');
  const [aulasCount, setAulasCount] = useState(0);
  const [valor, setValor] = useState('100');
  const [diaVencimento, setDiaVencimento] = useState('10');
  const [mes, setMes] = useState(new Date().toLocaleString('pt-BR', { month: 'long', year: 'numeric' }));
  const [enviando, setEnviando] = useState(false);
  const [chavePix, setChavePix] = useState('');
  const [modalPlanoVisivel, setModalPlanoVisivel] = useState(false);

  useEffect(() => {
    carregarDados();
  }, []);

  async function carregarDados() {
    try {
      if (!user || !alunoId) {
        router.replace('/empresa/professor/meus-alunos');
        return;
      }

      // Buscar dados do aluno
      const { data: alunoData } = await supabase
        .from('profiles')
        .select('id, name, username, foto_url, email, telefone, plano')
        .eq('id', alunoId as string)
        .single();

      setAluno(alunoData);

      // Contar aulas do mês
      const agora = new Date();
      const primeiroDia = new Date(agora.getFullYear(), agora.getMonth(), 1).toISOString();
      const ultimoDia = new Date(agora.getFullYear(), agora.getMonth() + 1, 0).toISOString();

      const { data: aulasData } = await supabase
        .from('aulas')
        .select('id')
        .eq('professor_id', user.id)
        .eq('aluno_id', alunoId)
        .eq('concluida', true)
        .gte('data_hora', primeiroDia)
        .lte('data_hora', ultimoDia);

      setAulasCount(aulasData?.length || 0);

      // Buscar chave PIX do professor
      const { data: professorData } = await supabase
        .from('profiles')
        .select('professor_chave_pix')
        .eq('id', user.id)
        .single();

      setChavePix(professorData?.professor_chave_pix || '');

      // Buscar todos os planos do professor
      const { data: planosData, error: planosError } = await supabase
        .from('professor_planos')
        .select('id, nome, aulas_por_mes, valor, tipo_cobranca')
        .eq('professor_id', user.id);

      if (planosError) {
        console.error('Erro ao carregar planos:', planosError);
      }
      
      setPlanos(planosData || []);

      // Buscar plano do aluno
      const { data: alunoPlanoDados } = await supabase
        .from('aluno_planos')
        .select('id, professor_planos(id, nome, aulas_por_mes, valor, tipo_cobranca), tipo_cobranca_aluno')
        .eq('aluno_id', alunoId)
        .eq('professor_id', user.id);

      if (alunoPlanoDados && alunoPlanoDados.length > 0) {
        const planoData = alunoPlanoDados[0].professor_planos;
        const plano = Array.isArray(planoData) ? planoData[0] : planoData;
        const tipoCobranca = alunoPlanoDados[0].tipo_cobranca_aluno || 'creditos';
        
        if (plano) {
          setPlanoAluno(plano);
          setTipoCobrancaSelecionado(tipoCobranca);
          // Calcular valor automaticamente baseado no tipo de cobranca selecionado
          if (tipoCobranca === 'creditos') {
            const valorPorAula = plano.valor / plano.aulas_por_mes;
            const valorCalculado = (valorPorAula * aulasCount).toFixed(2);
            setValor(valorCalculado);
          } else {
            // Se for fixo, usar o valor do plano
            setValor(plano.valor.toString());
          }
        }
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      Alert.alert('Erro', 'Não foi possível carregar os dados do aluno');
    } finally {
      setLoading(false);
    }
  }

  async function enviarCobrancaWhatsApp() {
    if (!aluno?.telefone) {
      Alert.alert('Erro', 'Este aluno não possui número de WhatsApp cadastrado');
      return;
    }

    try {
      setEnviando(true);

      let mensagem = '';

      if (tipoCobrancaSelecionado === 'creditos') {
        // Modelo de Créditos
        const aulasReposicao = planoAluno ? planoAluno.aulas_por_mes - aulasCount : 0;
        const aulasAPagar = aulasCount;
        
        mensagem = `Olá, ${aluno.name}! Tudo bem?\n*Aqui está o seu controle de aulas do mês*\n*Mês vigente:* ${mes}\n*Plano:* ${planoAluno?.nome}\n*Aulas realizadas:* ${aulasCount}\n*Aulas pendentes:* ${aulasReposicao}\n*Aulas a pagar:* ${aulasAPagar}\n*Valor do mês atual:* R$ ${valor}\n*Realizar o pagamento até o dia ${diaVencimento} de cada mês*\n*Chave Pix:* ${chavePix}`;
      } else {
        // Modelo Fixo Mensal
        mensagem = `Olá, ${aluno.name}! Tudo bem?\n*Aqui está o seu controle de aulas do mês*\n*Mês vigente:* ${mes}\n*Plano:* ${planoAluno?.nome}\n*Aulas realizadas:* ${aulasCount}\n*Valor do plano:* R$ ${planoAluno?.valor}\n*Valor a pagar:* R$ ${valor}\n*Realizar o pagamento até o dia ${diaVencimento} de cada mês*\n*Chave Pix:* ${chavePix}`;
      }
      
      // Formatar número para WhatsApp (remover caracteres especiais)
      const telefoneFormatado = aluno.telefone.replace(/\D/g, '');
      const urlWhatsApp = `https://wa.me/55${telefoneFormatado}?text=${encodeURIComponent(mensagem)}`;

      await Linking.openURL(urlWhatsApp);
      Alert.alert('Sucesso', 'Abrindo WhatsApp para enviar mensagem');
    } catch (error) {
      console.error('Erro ao enviar:', error);
      Alert.alert('Erro', 'Não foi possível abrir o WhatsApp');
    } finally {
      setEnviando(false);
    }
  }

  const handleSelecionarPlano = (plano: PlanoAluno) => {
    setPlanoAluno(plano);
    // Recalcular valor baseado no novo plano
    if (tipoCobrancaSelecionado === 'creditos') {
      const valorPorAula = plano.valor / plano.aulas_por_mes;
      const valorCalculado = (valorPorAula * aulasCount).toFixed(2);
      setValor(valorCalculado);
    } else {
      setValor(plano.valor.toString());
    }
    setModalPlanoVisivel(false);
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Detalhes do Aluno" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!aluno) {
    return (
      <View style={styles.container}>
        <AppHeader title="Detalhes do Aluno" showBack />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Aluno não encontrado</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Detalhes do Aluno" showBack />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Foto e Nome */}
        <View style={styles.headerSection}>
          {aluno.foto_url ? (
            <Image source={{ uri: aluno.foto_url }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={48} color="#6D4AFF" />
            </View>
          )}
          
          <Text style={styles.alunoName}>{aluno.name}</Text>
          
          {aluno.username && (
            <Text style={styles.alunoUsername}>@{aluno.username}</Text>
          )}

          {aluno.plan_type && (
            <View
              style={[
                styles.planoBadge,
                aluno.plan_type === 'premium'
                  ? styles.planoBadgePremium
                  : styles.planoBadgeFree,
              ]}
            >
              <Text
                style={[
                  styles.planoBadgeText,
                  aluno.plan_type === 'premium'
                    ? styles.planoBadgeTextPremium
                    : styles.planoBadgeTextFree,
                ]}
              >
                {aluno.plan_type === 'premium' ? 'Premium' : 'Free'}
              </Text>
            </View>
          )}
        </View>

        {/* Informações */}
        <View style={styles.infoSection}>
          {planoAluno && (
            <View style={styles.infoCard}>
              <Ionicons name="layers" size={24} color="#6D4AFF" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Plano</Text>
                <Text style={styles.infoValue}>{planoAluno.nome}</Text>
              </View>
            </View>
          )}

          <View style={styles.infoCard}>
            <Ionicons name="school-outline" size={24} color="#6D4AFF" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Aulas este mês</Text>
              <Text style={styles.infoValue}>{aulasCount}</Text>
            </View>
          </View>

          {planoAluno && (
            <View style={styles.infoCard}>
              <Ionicons name="calculator" size={24} color="#6D4AFF" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Valor por Aula</Text>
                <Text style={styles.infoValue}>
                  R$ {(planoAluno.valor / planoAluno.aulas_por_mes).toFixed(2)}
                </Text>
              </View>
            </View>
          )}

          {aluno.email && (
            <View style={styles.infoCard}>
              <Ionicons name="mail-outline" size={24} color="#6D4AFF" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>{aluno.email}</Text>
              </View>
            </View>
          )}

          {aluno.telefone && (
            <View style={styles.infoCard}>
              <Ionicons name="call-outline" size={24} color="#6D4AFF" />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>WhatsApp</Text>
                <Text style={styles.infoValue}>{aluno.telefone}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Seção de Cobrança */}
        <View style={styles.cobrancaSection}>
          <Text style={styles.sectionTitle}>Enviar Cobrança</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Plano do Aluno</Text>
            <TouchableOpacity
              style={styles.selectButton}
              onPress={() => setModalPlanoVisivel(true)}
            >
              <Text style={styles.selectButtonText}>
                {planoAluno?.nome || 'Selecione um plano'}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#6D4AFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.formGroup}>
            <View style={styles.labelContainer}>
              <Text style={styles.label}>Tipo de Cobrança</Text>
              <TouchableOpacity>
                <Ionicons name="help-circle" size={16} color="#6D4AFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.labelExplicacao}>
              {tipoCobrancaSelecionado === 'creditos'
                ? 'Aulas não realizadas ficam de crédito para o mês seguinte'
                : 'Valor fixo todo mês'}
            </Text>
            <View style={styles.tipoCobrancaContainer}>
              <TouchableOpacity
                style={[
                  styles.tipoCobrancaButton,
                  tipoCobrancaSelecionado === 'creditos' && styles.tipoCobrancaButtonActive,
                ]}
                onPress={() => {
                  setTipoCobrancaSelecionado('creditos');
                  if (planoAluno) {
                    const valorPorAula = planoAluno.valor / planoAluno.aulas_por_mes;
                    const valorCalculado = (valorPorAula * aulasCount).toFixed(2);
                    setValor(valorCalculado);
                  }
                }}
              >
                <Ionicons
                  name="card"
                  size={18}
                  color={tipoCobrancaSelecionado === 'creditos' ? '#FFF' : '#6D4AFF'}
                />
                <Text
                  style={[
                    styles.tipoCobrancaButtonText,
                    tipoCobrancaSelecionado === 'creditos' &&
                      styles.tipoCobrancaButtonTextActive,
                  ]}
                >
                  Créditos
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.tipoCobrancaButton,
                  tipoCobrancaSelecionado === 'fixo' && styles.tipoCobrancaButtonActive,
                ]}
                onPress={() => {
                  setTipoCobrancaSelecionado('fixo');
                  if (planoAluno) {
                    setValor(planoAluno.valor.toString());
                  }
                }}
              >
                <Ionicons
                  name="cash"
                  size={18}
                  color={tipoCobrancaSelecionado === 'fixo' ? '#FFF' : '#10B981'}
                />
                <Text
                  style={[
                    styles.tipoCobrancaButtonText,
                    tipoCobrancaSelecionado === 'fixo' &&
                      styles.tipoCobrancaButtonTextActive,
                  ]}
                >
                  Fixo
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Valor (R$)</Text>
            <TextInput
              style={styles.input}
              placeholder="100"
              value={valor}
              onChangeText={setValor}
              keyboardType="decimal-pad"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Mês</Text>
            <TextInput
              style={styles.input}
              placeholder="Março de 2026"
              value={mes}
              onChangeText={setMes}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Dia de Vencimento</Text>
            <TextInput
              style={styles.input}
              placeholder="10"
              value={diaVencimento}
              onChangeText={setDiaVencimento}
              keyboardType="number-pad"
            />
          </View>

          <TouchableOpacity
            style={[styles.enviarButton, enviando && styles.enviarButtonDisabled]}
            onPress={enviarCobrancaWhatsApp}
            disabled={enviando}
          >
            {enviando ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
                <Text style={styles.enviarButtonText}>Enviar via WhatsApp</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal de Seleção de Plano */}
      <Modal
        visible={modalPlanoVisivel}
        transparent
        animationType="fade"
        onRequestClose={() => setModalPlanoVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecione um Plano</Text>
              <TouchableOpacity onPress={() => setModalPlanoVisivel(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {planos.map((plano) => (
                <TouchableOpacity
                  key={plano.id}
                  style={[
                    styles.planoOption,
                    planoAluno?.id === plano.id && styles.planoOptionSelected,
                  ]}
                  onPress={() => handleSelecionarPlano(plano)}
                >
                  <View style={styles.planoOptionContent}>
                    <Text style={styles.planoOptionName}>{plano.nome}</Text>
                    <Text style={styles.planoOptionDetails}>
                      {plano.aulas_por_mes} aulas - R$ {plano.valor.toFixed(2)}
                    </Text>
                  </View>
                  {planoAluno?.id === plano.id && (
                    <Ionicons name="checkmark-circle" size={24} color="#10B981" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#6B7280',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 30,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 16,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#F3E8FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  alunoName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  alunoUsername: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 12,
  },
  planoBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  planoBadgePremium: {
    backgroundColor: '#6D4AFF',
  },
  planoBadgeFree: {
    backgroundColor: '#E5E7EB',
  },
  planoBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  planoBadgeTextPremium: {
    color: '#FBBF24',
  },
  planoBadgeTextFree: {
    color: '#6B7280',
  },
  infoSection: {
    gap: 12,
    marginBottom: 30,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  cobrancaSection: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 20,
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 16,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1F2937',
  },
  selectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F9FAFB',
  },
  selectButtonText: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },
  enviarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: '#25D366',
    borderRadius: 8,
    marginTop: 8,
  },
  enviarButtonDisabled: {
    opacity: 0.6,
  },
  enviarButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 15,
  },
  tipoCobrancaContainer: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 8,
  },
  tipoCobrancaButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  tipoCobrancaButtonActive: {
    backgroundColor: '#6D4AFF',
    borderColor: '#6D4AFF',
  },
  tipoCobrancaButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  tipoCobrancaButtonTextActive: {
    color: '#FFF',
  },
  labelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  labelExplicacao: {
    fontSize: 12,
    color: '#6D4AFF',
    fontWeight: '500',
    marginTop: 4,
    marginBottom: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  planoOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  planoOptionSelected: {
    backgroundColor: '#F3E8FF',
    borderColor: '#6D4AFF',
  },
  planoOptionContent: {
    flex: 1,
  },
  planoOptionName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  planoOptionDetails: {
    fontSize: 12,
    color: '#6B7280',
  },
});
