import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  TextInput,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import AppHeader from '../../../components/AppHeader';
import DatePickerModal from '../../../components/DatePickerModal';

interface Aula {
  id: string;
  professor_id: string;
  aluno_id: string;
  alunos_ids?: string[];
  data_hora: string;
  qr_code?: string;
  status?: string;
  tipo_aula?: string;
  local?: string;
  concluida?: boolean;
  profiles?: { name: string };
}

interface Aluno {
  aluno_id: string;
  profiles?: any;
}

// ✅ HELPER: Converter UTC para local e extrair hora
function extrairHora(data_hora: string): string {
  const dataHora = new Date(data_hora); // JavaScript converte UTC para local
  const horas = String(dataHora.getHours()).padStart(2, '0');
  const minutos = String(dataHora.getMinutes()).padStart(2, '0');
  return `${horas}:${minutos}`;
}

// ✅ HELPER: Extrair 3 primeiros nomes (ex: "Valmir de Souza")
function extrair3Nomes(nome: string): string {
  if (!nome) return '';
  const partes = nome.trim().split(' ');
  if (partes.length <= 3) return nome;
  return partes.slice(0, 3).join(' ');
}

export default function AgendaScreen() {
  const router = useRouter();
  const [aulas, setAulas] = useState<Aula[]>([]);
  const [alunosDisponiveis, setAlunosDisponiveis] = useState<Aluno[]>([]);
  const [aulaSelected, setAulaSelected] = useState<Aula | null>(null);
  const [aulaModalVisible, setAulaModalVisible] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [semanaAtual, setSemanaAtual] = useState(new Date());
  const [mostrarListaSubstituicao, setMostrarListaSubstituicao] = useState(false);
  const [editandoLocal, setEditandoLocal] = useState(false);
  const [novoLocal, setNovoLocal] = useState('');
  const [editandoHorario, setEditandoHorario] = useState(false);
  const [novaHora, setNovaHora] = useState('');
  const [editandoTipo, setEditandoTipo] = useState(false);
  const [editandoStatus, setEditandoStatus] = useState(false);

  const carregarAulas = useCallback(async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;

      const { data, error } = await supabase
        .from('aulas')
        .select('*, profiles:aluno_id(name)')
        .eq('professor_id', userData.user.id)
        .neq('status', 'cancelada')
        .order('data_hora', { ascending: true });

      if (error) throw error;
      setAulas(data || []);
    } catch (error) {
      console.error('Erro ao carregar aulas:', error);
    }
  }, []);

  const carregarAlunos = useCallback(async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;

      const { data, error } = await supabase
        .from('professor_alunos')
        .select('aluno_id, profiles:aluno_id(name)')
        .eq('professor_id', userData.user.id);

      if (error) throw error;
      setAlunosDisponiveis(data || []);
    } catch (error) {
      console.error('Erro ao carregar alunos:', error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregarAulas();
      carregarAlunos();
    }, [carregarAulas, carregarAlunos])
  );

  const getDiasDA = () => {
    const dias = [];
    const inicio = getInicioSemana(semanaAtual);
    for (let i = 0; i < 7; i++) {
      const data = new Date(inicio);
      data.setDate(data.getDate() + i);

      const aulasDodia = aulas.filter((aula) => {
        const aulaData = new Date(aula.data_hora);
        return (
          aulaData.getDate() === data.getDate() &&
          aulaData.getMonth() === data.getMonth() &&
          aulaData.getFullYear() === data.getFullYear()
        );
      });

      dias.push({
        dia: data.getDate(),
        mes: data.getMonth() + 1,
        ano: data.getFullYear(),
        nomeDia: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'][data.getDay()],
        aulas: aulasDodia,
      });
    }

    return dias;
  };

  const contarAulasUnicas = (aulas: Aula[]) => {
    const agrupadas: { [key: string]: Aula[] } = {};
    aulas.forEach((aula) => {
      const hora = extrairHora(aula.data_hora);
      const chave = `${hora}-${aula.tipo_aula || 'individual'}`;
      if (!agrupadas[chave]) agrupadas[chave] = [];
      agrupadas[chave].push(aula);
    });
    return Object.keys(agrupadas).length;
  };

  const getInicioSemana = (data: Date) => {
    const d = new Date(data);
    const day = d.getDay();
    const diff = d.getDate() - day;
    return new Date(d.setDate(diff));
  };

  const voltarSemana = () => {
    const novaData = new Date(semanaAtual);
    novaData.setDate(novaData.getDate() - 7);
    setSemanaAtual(novaData);
  };

  const avancarSemana = () => {
    const novaData = new Date(semanaAtual);
    novaData.setDate(novaData.getDate() + 7);
    setSemanaAtual(novaData);
  };

  const marcarComoConcluida = async (aula: Aula, concluida: boolean) => {
    try {
      setAtualizando(true);
      const { error } = await supabase
        .from('aulas')
        .update({ concluida })
        .eq('id', aula.id);

      if (error) throw error;

      const aulaAtualizada = { ...aula, concluida };
      setAulaSelected(aulaAtualizada);
      setAulas(aulas.map((a) => (a.id === aula.id ? aulaAtualizada : a)));

      Alert.alert('Sucesso', concluida ? 'Aula marcada como concluída' : 'Aula marcada como não concluída');
    } catch (error) {
      console.error('Erro:', error);
      Alert.alert('Erro', 'Não foi possível atualizar a aula');
    } finally {
      setAtualizando(false);
    }
  };

  const cancelarAula = async () => {
    if (!aulaSelected) return;

    Alert.alert('Cancelar Aula', 'Tem certeza que deseja cancelar esta aula?', [
      { text: 'Não', onPress: () => {} },
      {
        text: 'Sim',
        onPress: async () => {
          try {
            setAtualizando(true);
            const { error } = await supabase
              .from('aulas')
              .update({ status: 'cancelada' })
              .eq('id', aulaSelected.id);

            if (error) throw error;

            setAulas(aulas.filter((a) => a.id !== aulaSelected.id));
            setAulaModalVisible(false);
            Alert.alert('Sucesso', 'Aula cancelada');
          } catch (error) {
            console.error('Erro:', error);
            Alert.alert('Erro', 'Não foi possível cancelar a aula');
          } finally {
            setAtualizando(false);
          }
        },
      },
    ]);
  };

  const substituirAluno = async (novoAlunoId: string, alunoParaRemover: string) => {
    if (!aulaSelected) return;

    try {
      setAtualizando(true);

      const alunosIds = ((aulaSelected as any).alunos_ids || [aulaSelected.aluno_id]).filter(
        (id: string) => id !== alunoParaRemover
      );
      alunosIds.push(novoAlunoId);

      const { error } = await supabase
        .from('aulas')
        .update({
          alunos_ids: alunosIds,
          aluno_id: alunosIds[0],
        })
        .eq('id', aulaSelected.id);

      if (error) throw error;

      const novoAluno = alunosDisponiveis.find((a) => a.aluno_id === novoAlunoId);

      const aulaAtualizada = {
        ...aulaSelected,
        alunos_ids: alunosIds,
        aluno_id: alunosIds[0],
        profiles: novoAluno?.profiles || aulaSelected.profiles,
      };

      setAulaSelected(aulaAtualizada);
      setAulas(aulas.map((a) => (a.id === aulaSelected.id ? aulaAtualizada : a)));

      setMostrarListaSubstituicao(false);
      Alert.alert('Sucesso', 'Aluno substituído com sucesso');
    } catch (error) {
      console.error('Erro:', error);
      Alert.alert('Erro', 'Não foi possível substituir o aluno');
    } finally {
      setAtualizando(false);
    }
  };

  const adicionarAluno = async (novoAlunoId: string) => {
    if (!aulaSelected) return;

    try {
      setAtualizando(true);
      const alunosAtuais = (aulaSelected as any).alunos_ids || [aulaSelected.aluno_id];
      const alunosNovos = [...alunosAtuais, novoAlunoId];

      const { error } = await supabase
        .from('aulas')
        .update({ alunos_ids: alunosNovos })
        .eq('id', aulaSelected.id);

      if (error) throw error;

      const aulaAtualizada = { ...aulaSelected, alunos_ids: alunosNovos };
      setAulaSelected(aulaAtualizada);
      setAulas(aulas.map((a) => (a.id === aulaSelected.id ? aulaAtualizada : a)));

      setMostrarListaSubstituicao(false);
      Alert.alert('Sucesso', 'Aluno adicionado com sucesso');
    } catch (error) {
      console.error('Erro:', error);
      Alert.alert('Erro', 'Não foi possível adicionar o aluno');
    } finally {
      setAtualizando(false);
    }
  };

  const removerAluno = async (alunoIdParaRemover: string) => {
    if (!aulaSelected) return;

    try {
      setAtualizando(true);
      const alunosAtuais = (aulaSelected as any).alunos_ids || [aulaSelected.aluno_id];
      
      // Não permitir remover se restar apenas 1 aluno
      if (alunosAtuais.length <= 1) {
        Alert.alert('Aviso', 'Não é possível remover o único aluno da aula');
        return;
      }
      
      const alunosNovos = alunosAtuais.filter((id: string) => id !== alunoIdParaRemover);

      const { error } = await supabase
        .from('aulas')
        .update({ alunos_ids: alunosNovos })
        .eq('id', aulaSelected.id);

      if (error) throw error;

      const aulaAtualizada = { ...aulaSelected, alunos_ids: alunosNovos };
      setAulaSelected(aulaAtualizada);
      setAulas(aulas.map((a) => (a.id === aulaSelected.id ? aulaAtualizada : a)));

      setMostrarListaSubstituicao(false);
      Alert.alert('Sucesso', 'Aluno removido com sucesso');
    } catch (error) {
      console.error('Erro:', error);
      Alert.alert('Erro', 'Não foi possível remover o aluno');
    } finally {
      setAtualizando(false);
    }
  };

  const atualizarLocal = async (novoLocal: string) => {
    if (!aulaSelected) return;

    try {
      setAtualizando(true);
      const { error } = await supabase
        .from('aulas')
        .update({ local: novoLocal || null })
        .eq('id', aulaSelected.id);

      if (error) throw error;

      const aulaAtualizada = { ...aulaSelected, local: novoLocal };
      setAulaSelected(aulaAtualizada);
      setAulas(aulas.map((a) => (a.id === aulaSelected.id ? aulaAtualizada : a)));

      setEditandoLocal(false);
      Alert.alert('Sucesso', 'Local atualizado');
    } catch (error) {
      console.error('Erro:', error);
      Alert.alert('Erro', 'Não foi possível atualizar o local');
    } finally {
      setAtualizando(false);
    }
  };

  const atualizarHorario = async (novaHora: string) => {
    if (!aulaSelected) return;

    try {
      setAtualizando(true);
      const dataAtual = new Date(aulaSelected.data_hora);
      const [horas, minutos] = novaHora.split(':');
      
      // Converter para UTC-3 corretamente
      const dataLocal = new Date(dataAtual.getTime() + 3 * 60 * 60 * 1000);
      dataLocal.setUTCHours(parseInt(horas), parseInt(minutos), 0);
      const dataFinal = new Date(dataLocal.getTime() - 3 * 60 * 60 * 1000);

      const { error } = await supabase
        .from('aulas')
        .update({ data_hora: dataFinal.toISOString() })
        .eq('id', aulaSelected.id);

      if (error) throw error;

      const aulaAtualizada = { ...aulaSelected, data_hora: dataFinal.toISOString() };
      setAulaSelected(aulaAtualizada);
      setAulas(aulas.map((a) => (a.id === aulaSelected.id ? aulaAtualizada : a)));

      setEditandoHorario(false);
      Alert.alert('Sucesso', 'Horário atualizado');
    } catch (error) {
      console.error('Erro:', error);
      Alert.alert('Erro', 'Não foi possível atualizar o horário');
    } finally {
      setAtualizando(false);
    }
  };

  const atualizarTipoAula = async (novoTipo: string) => {
    if (!aulaSelected) return;

    try {
      setAtualizando(true);
      const { error } = await supabase
        .from('aulas')
        .update({ tipo_aula: novoTipo })
        .eq('id', aulaSelected.id);

      if (error) throw error;

      const aulaAtualizada = { ...aulaSelected, tipo_aula: novoTipo };
      setAulaSelected(aulaAtualizada);
      setAulas(aulas.map((a) => (a.id === aulaSelected.id ? aulaAtualizada : a)));

      setEditandoTipo(false);
      Alert.alert('Sucesso', 'Tipo de aula atualizado');
    } catch (error) {
      console.error('Erro:', error);
      Alert.alert('Erro', 'Não foi possível atualizar o tipo');
    } finally {
      setAtualizando(false);
    }
  };

  const atualizarStatus = async (novoStatus: string) => {
    if (!aulaSelected) return;

    try {
      setAtualizando(true);
      const { error } = await supabase
        .from('aulas')
        .update({ status: novoStatus })
        .eq('id', aulaSelected.id);

      if (error) throw error;

      const aulaAtualizada = { ...aulaSelected, status: novoStatus };
      setAulaSelected(aulaAtualizada);
      setAulas(aulas.map((a) => (a.id === aulaSelected.id ? aulaAtualizada : a)));

      setEditandoStatus(false);
      Alert.alert('Sucesso', 'Status atualizado');
    } catch (error) {
      console.error('Erro:', error);
      Alert.alert('Erro', 'Não foi possível atualizar o status');
    } finally {
      setAtualizando(false);
    }
  };

  const obterTodosAlunosDaAula = (aula: Aula) => {
    if (!aula.alunos_ids || aula.alunos_ids.length === 0) {
      return [(aula.profiles?.name || 'Aluno')];
    }

    const nomes = aula.alunos_ids.map((alunoId: string) => {
      const aluno = alunosDisponiveis.find((a) => a.aluno_id === alunoId);
      return aluno?.profiles?.name || 'Aluno';
    });

    return nomes;
  };

  const obterNomesAlunosDaAula = (aula: Aula) => {
    return obterTodosAlunosDaAula(aula)
      .map(nome => extrair3Nomes(nome))
      .join(' / ');
  };

  const obterTipoAula = (aula: Aula) => {
    const alunosIds = aula.alunos_ids || [aula.aluno_id];
    const quantidade = alunosIds.length;
    if (quantidade === 1) return 'Individual';
    if (quantidade === 2) return 'Dupla';
    if (quantidade === 3) return 'Trio';
    if (quantidade >= 4) return 'Grupo';
    return 'Individual';
  };

  const dias = getDiasDA();
  const inicioSemana = getInicioSemana(semanaAtual);
  const fimSemana = new Date(inicioSemana);
  fimSemana.setDate(fimSemana.getDate() + 6);

  return (
    <View style={styles.container}>
      <AppHeader title="Agenda" showBack />

      <View style={styles.weekNavigation}>
        <TouchableOpacity onPress={voltarSemana}>
          <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>
        <Text style={styles.weekText}>
          {inicioSemana.getDate()} de {['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][inicioSemana.getMonth()]} - {fimSemana.getDate()} de{' '}
          {['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][fimSemana.getMonth()]}
        </Text>
        <TouchableOpacity onPress={avancarSemana}>
          <Ionicons name="chevron-forward" size={24} color="#6D4AFF" />
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.novaAulaButton} onPress={() => router.push('/empresa/professor/agendar-aula')}>
        <Ionicons name="add-circle" size={24} color="#FFF" />
        <Text style={styles.novaAulaText}>Agendar Nova Aula</Text>
      </TouchableOpacity>

      <ScrollView style={styles.content}>
        {dias.map((dia) => (
          <View key={`${dia.dia}-${dia.mes}-${dia.ano}`}>
            <View style={styles.diaHeader}>
              <Text style={styles.diaText}>
                {dia.nomeDia.toUpperCase()} {dia.dia}
              </Text>
              <Text style={styles.aulasCount}>{contarAulasUnicas(dia.aulas)} {contarAulasUnicas(dia.aulas) === 1 ? 'aula' : 'aulas'}</Text>
            </View>

            {dia.aulas.length === 0 ? (
              <Text style={styles.semAula}>Sem aula</Text>
            ) : (
              dia.aulas.map((aula) => (
                <TouchableOpacity
                  key={aula.id}
                  style={[styles.aulaCard, aula.concluida && styles.aulaCardConcluida]}
                  onPress={() => {
                    setAulaSelected(aula);
                    setNovoLocal(aula.local || '');
                    setEditandoLocal(false);
                    setEditandoHorario(false);
                    setEditandoTipo(false);
                    setEditandoStatus(false);
                    setMostrarListaSubstituicao(false);
                    setAulaModalVisible(true);
                  }}
                >
                  <View style={styles.aulaCardContent}>
                    {/* Primeira linha: Horário | Nomes dos alunos | Check/Seta */}
                    <View style={styles.aulaCardFirstRow}>
                      <Text style={styles.aulaHora}>
                        {extrairHora(aula.data_hora)}
                      </Text>
                      <Text style={styles.aulaNome}>{obterNomesAlunosDaAula(aula)}</Text>
                      {aula.concluida ? (
                        <Ionicons name="checkmark-circle" size={24} color="#10B981" />
                      ) : (
                        <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
                      )}
                    </View>
                    {/* Segunda linha: Tipo | Status | Local */}
                    <View style={styles.aulaCardSecondRow}>
                      <View style={[styles.aulaTag, styles.tagTipo]}>
                        <Text style={styles.aulaTagText}>{obterTipoAula(aula)}</Text>
                      </View>
                      <View style={[styles.aulaTag, aula.status === 'reposição' ? styles.tagReposicao : styles.tagNormal]}>
                        <Text style={styles.aulaTagText}>{aula.status === 'reposição' ? 'Reposição' : 'Normal'}</Text>
                      </View>
                      {aula.local && <Text style={styles.aulaLocalTag}>{aula.local}</Text>}
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        ))}
      </ScrollView>

      <Modal visible={aulaModalVisible} transparent animationType="slide" onRequestClose={() => setAulaModalVisible(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Detalhes da Aula</Text>
              <TouchableOpacity onPress={() => setAulaModalVisible(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            {aulaSelected && (
              <ScrollView style={styles.modalBody}>
                <View style={styles.editableCard}>
                  <View style={styles.editableHeader}>
                    <Ionicons name="people-outline" size={24} color="#6D4AFF" />
                    <Text style={styles.editableLabel}>Alunos</Text>
                    <TouchableOpacity style={styles.editButton} onPress={() => setMostrarListaSubstituicao(!mostrarListaSubstituicao)}>
                      <Text style={styles.editButtonText}>Editar</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.editableValue}>{obterNomesAlunosDaAula(aulaSelected)}</Text>

                  {mostrarListaSubstituicao && (
                    <View style={styles.editableOptions}>
                      <Text style={styles.substituicaoTitle}>Clique no aluno para substituir:</Text>
                      {obterTodosAlunosDaAula(aulaSelected).map((nome, idx) => {
                        const alunoId = ((aulaSelected as any).alunos_ids || [aulaSelected.aluno_id])[idx] || `aluno-${idx}`;
                        const alunosParaAdicionar = alunosDisponiveis.filter((a) => !((aulaSelected as any).alunos_ids || [aulaSelected.aluno_id]).includes(a.aluno_id));

                        return (
                          <View key={`${alunoId}-${idx}`} style={styles.alunoRemocaoItem}>
                            <TouchableOpacity
                              style={{ flex: 1 }}
                              onPress={() => {
                                if (alunosParaAdicionar.length === 0) {
                                  Alert.alert('Aviso', 'Não há alunos disponíveis para substituir');
                                  return;
                                }
                                Alert.alert(
                                  `Substituir ${nome}`,
                                  'Selecione o novo aluno:',
                                  alunosParaAdicionar.map((aluno) => ({
                                    text: aluno.profiles?.name || 'Aluno',
                                    onPress: () => {
                                      substituirAluno(aluno.aluno_id, alunoId);
                                    },
                                  }))
                                );
                              }}
                            >
                              <Text style={styles.optionText}>{nome}</Text>
                            </TouchableOpacity>
                            <Ionicons name="swap-horizontal" size={16} color="#6D4AFF" />
                            <TouchableOpacity
                              onPress={() => removerAluno(alunoId)}
                              style={{ marginLeft: 8 }}
                            >
                              <Ionicons name="close-circle" size={16} color="#EF4444" />
                            </TouchableOpacity>
                          </View>
                        );
                      })}
                      {((aulaSelected as any).alunos_ids || [aulaSelected.aluno_id]).length < 4 && (
                        <TouchableOpacity
                          style={[styles.alunoRemocaoItem, { marginTop: 12, backgroundColor: '#E0E7FF' }]}
                          onPress={() => {
                            const alunosParaAdicionar = alunosDisponiveis.filter((a) => !((aulaSelected as any).alunos_ids || [aulaSelected.aluno_id]).includes(a.aluno_id));
                            if (alunosParaAdicionar.length === 0) {
                              Alert.alert('Aviso', 'Não há alunos disponíveis para adicionar');
                              return;
                            }
                            Alert.alert(
                              'Adicionar Aluno',
                              'Selecione o aluno:',
                              alunosParaAdicionar.map((aluno) => ({
                                text: aluno.profiles?.name || 'Aluno',
                                onPress: () => {
                                  adicionarAluno(aluno.aluno_id);
                                },
                              }))
                            );
                          }}
                        >
                          <Ionicons name="add-circle" size={20} color="#6D4AFF" />
                          <Text style={[styles.optionText, { color: '#6D4AFF', fontWeight: '600' }]}>Adicionar Aluno</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>

                <View style={styles.editableCard}>
                  <View style={styles.editableHeader}>
                    <Ionicons name="time-outline" size={24} color="#6D4AFF" />
                    <Text style={styles.editableLabel}>Horário</Text>
                    <TouchableOpacity style={styles.editButton} onPress={() => setEditandoHorario(!editandoHorario)}>
                      <Text style={styles.editButtonText}>Editar</Text>
                    </TouchableOpacity>
                  </View>
                  {editandoHorario ? (
                    <View style={styles.editInputContainer}>
                      <TextInput style={styles.editInput} placeholder="HH:MM" value={novaHora} onChangeText={setNovaHora} placeholderTextColor="#999" />
                      <TouchableOpacity style={styles.saveButton} onPress={() => atualizarHorario(novaHora)} disabled={atualizando}>
                        {atualizando ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveButtonText}>Salvar</Text>}
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <Text style={styles.editableValue}>
                      {extrairHora(aulaSelected.data_hora)}
                    </Text>
                  )}
                </View>

                <View style={styles.editableCard}>
                  <View style={styles.editableHeader}>
                    <Ionicons name="location-outline" size={24} color="#6D4AFF" />
                    <Text style={styles.editableLabel}>Local</Text>
                    <TouchableOpacity style={styles.editButton} onPress={() => setEditandoLocal(!editandoLocal)}>
                      <Text style={styles.editButtonText}>Editar</Text>
                    </TouchableOpacity>
                  </View>
                  {editandoLocal ? (
                    <View style={styles.editInputContainer}>
                      <TextInput style={styles.editInput} value={novoLocal} onChangeText={setNovoLocal} placeholder="Digite o local" placeholderTextColor="#999" />
                      <TouchableOpacity style={styles.saveButton} onPress={() => atualizarLocal(novoLocal)} disabled={atualizando}>
                        {atualizando ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveButtonText}>Salvar</Text>}
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <Text style={styles.editableValue}>{aulaSelected.local || 'Não informado'}</Text>
                  )}
                </View>

                <View style={styles.editableCard}>
                  <View style={styles.editableHeader}>
                    <Ionicons name="flag-outline" size={24} color="#6D4AFF" />
                    <Text style={styles.editableLabel}>Tipo de Aula</Text>
                    <TouchableOpacity style={styles.editButton} onPress={() => setEditandoTipo(!editandoTipo)}>
                      <Text style={styles.editButtonText}>Editar</Text>
                    </TouchableOpacity>
                  </View>
                  {editandoTipo ? (
                    <View style={styles.editableOptions}>
                      {['individual', 'dupla', 'trio', 'grupo'].map((tipo) => (
                        <TouchableOpacity
                          key={tipo}
                          style={styles.optionItem}
                          onPress={() => {
                            atualizarTipoAula(tipo);
                            setEditandoTipo(false);
                          }}
                        >
                          <Text style={[styles.optionText, aulaSelected.tipo_aula === tipo && { fontWeight: 'bold', color: '#6D4AFF' }]}>
                            {tipo.charAt(0).toUpperCase() + tipo.slice(1)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.editableValue}>{aulaSelected.tipo_aula || 'Individual'}</Text>
                  )}
                </View>

                <View style={styles.editableCard}>
                  <View style={styles.editableHeader}>
                    <Ionicons name="information-circle-outline" size={24} color="#6D4AFF" />
                    <Text style={styles.editableLabel}>Status</Text>
                    <TouchableOpacity style={styles.editButton} onPress={() => setEditandoStatus(!editandoStatus)}>
                      <Text style={styles.editButtonText}>Editar</Text>
                    </TouchableOpacity>
                  </View>
                  {editandoStatus ? (
                    <View style={styles.editableOptions}>
                      {[
                        { label: 'Normal', value: 'agendada' },
                        { label: 'Reposição', value: 'reposição' },
                      ].map((status) => (
                        <TouchableOpacity
                          key={status.value}
                          style={styles.optionItem}
                          onPress={() => {
                            atualizarStatus(status.value);
                            setEditandoStatus(false);
                          }}
                        >
                          <Text style={[styles.optionText, aulaSelected.status === status.value && { fontWeight: 'bold', color: '#6D4AFF' }]}>
                            {status.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.editableValue}>{aulaSelected.status === 'reposição' ? 'Reposição' : 'Normal'}</Text>
                  )}
                </View>

                <View style={styles.modalButtons}>
                  {!aulaSelected.concluida ? (
                    <TouchableOpacity style={[styles.modalButton, styles.modalButtonSuccess]} onPress={() => marcarComoConcluida(aulaSelected, true)} disabled={atualizando}>
                      {atualizando ? <ActivityIndicator color="#FFF" /> : <>
                          <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                          <Text style={styles.modalButtonText}>Marcar como Concluída</Text>
                        </>}
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity style={[styles.modalButton, styles.modalButtonWarning]} onPress={() => marcarComoConcluida(aulaSelected, false)} disabled={atualizando}>
                      {atualizando ? <ActivityIndicator color="#FFF" /> : <>
                          <Ionicons name="close-circle" size={20} color="#FFF" />
                          <Text style={styles.modalButtonText}>Marcar como Não Concluída</Text>
                        </>}
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity style={[styles.modalButton, styles.modalButtonDanger]} onPress={cancelarAula} disabled={atualizando}>
                    {atualizando ? <ActivityIndicator color="#FFF" /> : <>
                        <Ionicons name="trash" size={20} color="#FFF" />
                        <Text style={styles.modalButtonText}>Cancelar Aula</Text>
                      </>}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  weekNavigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  weekText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  novaAulaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 12,
    paddingVertical: 12,
    backgroundColor: '#6D4AFF',
    borderRadius: 8,
  },
  novaAulaText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  diaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  diaText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  aulasCount: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  semAula: {
    fontSize: 13,
    color: '#D1D5DB',
    textAlign: 'center',
    paddingVertical: 12,
  },
  aulaCard: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 8,
    backgroundColor: '#FFF',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#6D4AFF',
  },
  aulaCardConcluida: {
    opacity: 0.6,
  },
  aulaCardContent: {
    flex: 1,
  },
  aulaCardFirstRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  aulaCardSecondRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    alignItems: 'center',
    marginLeft: 68,
  },
  aulaLeft: {
    width: 60,
  },
  aulaHora: {
    fontSize: 16,
    fontWeight: '700',
    color: '#6D4AFF',
    minWidth: 50,
  },
  aulaMiddle: {
    flex: 1,
  },
  aulaNome: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    flex: 1,
  },
  aulaLocal: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 6,
  },
  aulaLocalInline: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 'auto',
  },
  aulaTagsContainer: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  aulaTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  tagNormal: {
    backgroundColor: '#640a58',
  },
  tagReposicao: {
    backgroundColor: '#FED7AA',
  },
  tagConcluida: {
    backgroundColor: '#1f7b4b',
  },
  tagTipo: {
    backgroundColor: '#07867f',
  },
  aulaLocalTag: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#04389f',
    borderRadius: 6,
  },
  aulaTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  editableCard: {
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
  },
  editableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  editableLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginLeft: 8,
  },
  editableValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  editButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#E0E7FF',
    borderRadius: 4,
  },
  editButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6D4AFF',
  },
  editInputContainer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  editInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    fontSize: 14,
  },
  saveButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#6D4AFF',
    borderRadius: 6,
  },
  saveButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 12,
  },
  editableOptions: {
    marginTop: 8,
    backgroundColor: '#FFF',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  optionItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  optionText: {
    fontSize: 13,
    color: '#1F2937',
  },
  substituicaoTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    paddingHorizontal: 12,
    paddingTop: 8,
    marginBottom: 4,
  },
  alunoRemocaoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalButtons: {
    gap: 8,
    paddingBottom: 16,
    marginTop: 12,
  },
  modalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 8,
  },
  modalButtonSuccess: {
    backgroundColor: '#10B981',
  },
  modalButtonWarning: {
    backgroundColor: '#F59E0B',
  },
  modalButtonDanger: {
    backgroundColor: '#EF4444',
  },
  modalButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 14,
  },
});
