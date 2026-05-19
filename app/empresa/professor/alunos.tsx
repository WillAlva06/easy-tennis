// app/empresa/professor/meus-alunos.tsx — CORRIGIDO
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  ScrollView,
  FlatList,
  TextInput,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/AuthContext';
import AppHeader from '../../../components/AppHeader';

interface Aluno {
  id: string;
  name: string;
  username?: string;
  foto_url?: string;
  email?: string;
  plan_type?: 'free' | 'premium';
}

interface AlunoAdicionado {
  professor_id: string;
  aluno_id: string;
  data_adicao: string;
}

export default function MeusAlunosScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState('');
  const [alunosDisponiveis, setAlunosDisponiveis] = useState<Aluno[]>([]);
  const [alunosAdicionados, setAlunosAdicionados] = useState<Aluno[]>([]);
  const [buscaRealizada, setBuscaRealizada] = useState(false);

useEffect(() => {
  if (user) carregarAlunosAdicionados();
}, [user]);

  useEffect(() => {
    if (busca.trim().length > 0) {
      buscarAlunosRealTime();
    } else {
      setAlunosDisponiveis([]);
      setBuscaRealizada(false);
    }
  }, [busca]);

  async function carregarAlunosAdicionados() {
    try {
      if (!user) {
        router.replace('/empresa/login');
        return;
      }

      // Buscar alunos já adicionados por este professor
      const { data: relacoesData } = await supabase
        .from('professor_alunos')
        .select('aluno_id')
        .eq('professor_id', user.id);

      if (relacoesData && relacoesData.length > 0) {
        const alunoIds = relacoesData.map((r: any) => r.aluno_id);
        
        const { data: alunosData } = await supabase
          .from('profiles')
          .select('id, name, username, foto_url, email, plan_type, telefone')
          .in('id', alunoIds);

        setAlunosAdicionados(alunosData || []);
      }
    } catch (error) {
      console.error('Erro ao carregar alunos adicionados:', error);
    }
  }

  async function buscarAlunosRealTime() {
    try {
      setLoading(true);
      setBuscaRealizada(true);

      console.log('🔍 Buscando por:', busca);

      // Buscar usuários pelo nome ou username em tempo real
      const { data: alunosData, error } = await supabase
        .from('profiles')
        .select('id, name, username, foto_url, email, plan_type')
        .or(`name.ilike.%${busca}%,username.ilike.%${busca}%`)
        .limit(20);

      console.log('📊 Resultados:', alunosData);
      console.log('❌ Erro (se houver):', error);

      setAlunosDisponiveis(alunosData || []);
    } catch (error) {
      console.error('❌ Erro ao buscar alunos:', error);
    } finally {
      setLoading(false);
    }
  }

  async function adicionarAluno(aluno: Aluno) {
    try {
      if (!user) return;

      // Verificar se já foi adicionado
      const { data: existente } = await supabase
        .from('professor_alunos')
        .select('id')
        .eq('professor_id', user.id)
        .eq('aluno_id', aluno.id)
        .single();

      if (existente) {
        Alert.alert('Aviso', 'Este aluno já foi adicionado');
        return;
      }

      // Adicionar relação professor-aluno
      const { error } = await supabase
        .from('professor_alunos')
        .insert({
          professor_id: user.id,
          aluno_id: aluno.id,
          data_adicao: new Date().toISOString(),
        });

      if (error) throw error;

      Alert.alert('Sucesso', `${aluno.name} foi adicionado aos seus alunos!`);
      
      // Atualizar listas
      setAlunosAdicionados([...alunosAdicionados, aluno]);
      setAlunosDisponiveis(alunosDisponiveis.filter(a => a.id !== aluno.id));
    } catch (error) {
      console.error('Erro ao adicionar aluno:', error);
      Alert.alert('Erro', 'Não foi possível adicionar o aluno');
    }
  }

  async function removerAluno(aluno: Aluno) {
    try {
      if (!user) return;

      const { error } = await supabase
        .from('professor_alunos')
        .delete()
        .eq('professor_id', user.id)
        .eq('aluno_id', aluno.id);

      if (error) throw error;

      Alert.alert('Removido', `${aluno.name} foi removido dos seus alunos`);
      setAlunosAdicionados(alunosAdicionados.filter(a => a.id !== aluno.id));
    } catch (error) {
      console.error('Erro ao remover aluno:', error);
      Alert.alert('Erro', 'Não foi possível remover o aluno');
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Meus Alunos" showBack />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Seção de Busca */}
        <View style={styles.searchSection}>
          <Text style={styles.sectionTitle}>Adicionar Aluno</Text>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#9CA3AF" />
            <TextInput
              style={styles.searchInput}
              placeholder="Digite o nome do aluno"
              value={busca}
              onChangeText={setBusca}
              placeholderTextColor="#D1D5DB"
            />
          </View>
          {loading && (
            <View style={styles.loadingIndicator}>
              <ActivityIndicator color="#6D4AFF" size="small" />
              <Text style={styles.loadingText}>Buscando...</Text>
            </View>
          )}
        </View>

        {/* Resultados da Busca */}
        {buscaRealizada && alunosDisponiveis.length > 0 && (
          <View style={styles.resultadosSection}>
            <Text style={styles.sectionTitle}>Resultados da Busca</Text>
            <FlatList
              data={alunosDisponiveis}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <View style={styles.alunoCard}>
                  <View style={styles.alunoInfo}>
                    {item.foto_url ? (
                      <Image
                        source={{ uri: item.foto_url }}
                        style={styles.avatar}
                      />
                    ) : (
                      <View style={styles.avatarPlaceholder}>
                        <Ionicons name="person" size={24} color="#6D4AFF" />
                      </View>
                    )}
                    <View style={styles.alunoDetails}>
                      <Text style={styles.alunoName}>{item.name}</Text>
                      <View style={styles.alunoMeta}>
                        {item.username && (
                          <Text style={styles.alunoUsername}>@{item.username}</Text>
                        )}
                        {item.plan_type === 'premium' && (
                          <View style={styles.planoBadgePremium}>
                            <Ionicons
                              name="tennisball"
                              size={12}
                              color="#FFF"
                            />
                            <Text style={styles.planoBadgeTextPremium}>
                              Premium
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.addButton}
                    onPress={() => adicionarAluno(item)}
                  >
                    <Ionicons name="add-circle" size={28} color="#6D4AFF" />
                  </TouchableOpacity>
                </View>
              )}
            />
          </View>
        )}

        {/* Alunos Adicionados */}
        {alunosAdicionados.length > 0 && (
          <View style={styles.alunosSection}>
            <Text style={styles.sectionTitle}>
              Seus Alunos ({alunosAdicionados.length})
            </Text>
            <FlatList
              data={alunosAdicionados}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.alunoCard}
                  onPress={() => router.push(`/empresa/professor/detalhes-aluno?alunoId=${item.id}`)}
                >
                  <View style={styles.alunoInfo}>
                    {item.foto_url ? (
                      <Image
                        source={{ uri: item.foto_url }}
                        style={styles.avatar}
                      />
                    ) : (
                      <View style={styles.avatarPlaceholder}>
                        <Ionicons name="person" size={24} color="#6D4AFF" />
                      </View>
                    )}
                    <View style={styles.alunoDetails}>
                      <Text style={styles.alunoName}>{item.name}</Text>
                      <View style={styles.alunoMeta}>
                        {item.username && (
                          <Text style={styles.alunoUsername}>@{item.username}</Text>
                        )}
                        {item.plan_type === 'premium' && (
                          <View style={styles.planoBadgePremium}>
                            <Ionicons
                              name="tennisball"
                              size={12}
                              color="#FFF"
                            />
                            <Text style={styles.planoBadgeTextPremium}>
                              Premium
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.removeButton}
                    onPress={() => removerAluno(item)}
                  >
                    <Ionicons name="trash-outline" size={20} color="#EF4444" />
                  </TouchableOpacity>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        {/* Mensagem vazia */}
        {!loading && alunosAdicionados.length === 0 && buscaRealizada === false && (
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyStateText}>Nenhum aluno adicionado ainda</Text>
            <Text style={styles.emptyStateSubtext}>
              Use a busca acima para encontrar e adicionar alunos
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  content: { flex: 1, padding: 16 },

  searchSection: { marginBottom: 24, gap: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 14,
    color: '#1F2937',
  },
  loadingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  loadingText: { fontSize: 12, color: '#6B7280' },

  resultadosSection: { marginBottom: 24 },
  alunosSection: { marginBottom: 24 },

  alunoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    marginTop: 12,
    borderRadius: 12,
    padding: 12,
    marginBottom: -4,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  alunoInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(109, 74, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alunoDetails: { flex: 1, gap: 4 },
  alunoName: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  alunoMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  alunoUsername: { fontSize: 12, color: '#6B7280' },

  planoBadgePremium: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#6D4AFF',
  },
  planoBadgeTextPremium: { fontSize: 11, fontWeight: '700', color: '#FFF' },

  addButton: { padding: 8 },
  removeButton: { padding: 8 },

  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyStateText: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  emptyStateSubtext: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
});
