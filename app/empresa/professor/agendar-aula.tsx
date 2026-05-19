// app/empresa/professor/agendar-aula.tsx
// ✅ VERSÃO SIMPLES E CORRIGIDA
// - ✅ Timezone super simples (apenas getTimezoneOffset())
// - ✅ Sem erros NaN
// - ✅ Funciona em qualquer fuso horário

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
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/AuthContext';
import AppHeader from '../../../components/AppHeader';
import DatePickerModal from '../../../components/DatePickerModal';

interface Aluno {
  id: string;
  name: string;
}

export default function AgendarAulaScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  
  // Estados do formulário
  const [dataHoraAgendamento, setDataHoraAgendamento] = useState<Date>(
    new Date(new Date().setHours(17, 0, 0, 0))
  );
  const [showDateTimePicker, setShowDateTimePicker] = useState(false);
  const [tipoAula, setTipoAula] = useState<'individual' | 'dupla' | 'trio' | 'grupo'>('individual');
  const [selectedAlunos, setSelectedAlunos] = useState<Aluno[]>([]);
  const [showAlunoModal, setShowAlunoModal] = useState(false);
  const [status, setStatus] = useState<'normal' | 'reposição'>('normal');
  const [local, setLocal] = useState('');
  const [agendando, setAgendando] = useState(false);

  useEffect(() => {
    carregarAlunos();
  }, []);

  async function carregarAlunos() {
    try {
      if (!user) {
        router.replace('/empresa/login');
        return;
      }

      // Buscar alunos adicionados pelo professor
      const { data: relacoesData } = await supabase
        .from('professor_alunos')
        .select('aluno_id')
        .eq('professor_id', user.id);

      if (relacoesData && relacoesData.length > 0) {
        const alunoIds = relacoesData.map((r: any) => r.aluno_id);
        
        const { data: alunosData } = await supabase
          .from('profiles')
          .select('id, name')
          .in('id', alunoIds);

        setAlunos(alunosData || []);
      }
    } catch (error) {
      console.error('❌ Erro ao carregar alunos:', error);
      Alert.alert('Erro', 'Não foi possível carregar os alunos');
    } finally {
      setLoading(false);
    }
  }

  function toggleAlunoSelection(aluno: Aluno) {
    const isSelected = selectedAlunos.some(a => a.id === aluno.id);
    
    if (tipoAula === 'individual') {
      // Individual: só um aluno
      setSelectedAlunos(isSelected ? [] : [aluno]);
    } else {
      // Dupla, Trio, Grupo: múltiplos alunos
      if (isSelected) {
        setSelectedAlunos(selectedAlunos.filter(a => a.id !== aluno.id));
      } else {
        setSelectedAlunos([...selectedAlunos, aluno]);
      }
    }
  }

  async function agendar() {
    if (selectedAlunos.length === 0) {
      Alert.alert('Erro', 'Selecione pelo menos um aluno');
      return;
    }

    try {
      setAgendando(true);

      // ✅ SUPER SIMPLES: Apenas use a data como está
      // O Supabase vai interpretar como local e converter para UTC automaticamente
      // Ou envie já em ISO string (que é o que o DatePickerModal retorna)
      
      const dataHoraISO = dataHoraAgendamento.toISOString();

      console.log('🕐 Horário local:', dataHoraAgendamento.toLocaleString());
      console.log('🕐 Horário ISO (enviando):', dataHoraISO);

      // ✅ CORRIGIDO: Criar UMA aula com TODOS os alunos (não uma por aluno!)
      const { error } = await supabase
        .from('aulas')
        .insert({
          professor_id: user!.id,
          aluno_id: selectedAlunos[0].id,  // Primeiro aluno (obrigatório)
          alunos_ids: selectedAlunos.map(a => a.id),  // ✅ TODOS os alunos em array!
          data_hora: dataHoraISO,
          status: status === 'normal' ? 'agendada' : 'reposição',
          tipo_aula: tipoAula,
          local: local || null,
        });

      if (error) {
        console.error('❌ Erro ao agendar:', error);
        Alert.alert('Erro', 'Não foi possível agendar a aula');
        return;
      }

      Alert.alert('✅ Sucesso', `Aula agendada com sucesso para ${selectedAlunos.length} aluno(s)!`);
      router.back();
    } catch (error) {
      console.error('❌ Erro ao agendar:', error);
      Alert.alert('Erro', 'Não foi possível agendar a aula');
    } finally {
      setAgendando(false);
    }
  }

  function formatarDataHora(date: Date) {
    const dia = String(date.getDate()).padStart(2, '0');
    const mes = String(date.getMonth() + 1).padStart(2, '0');
    const ano = date.getFullYear();
    const horas = String(date.getHours()).padStart(2, '0');
    const minutos = String(date.getMinutes()).padStart(2, '0');
    return `${dia}/${mes}/${ano} às ${horas}:${minutos}`;
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Agendar Aula" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Agendar Aula" showBack />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Data e Hora - Campo Único */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Data e Horário</Text>
          <TouchableOpacity
            style={styles.dateTimeButton}
            onPress={() => setShowDateTimePicker(true)}
          >
            <Ionicons name="calendar-outline" size={20} color="#6D4AFF" />
            <Text style={styles.dateTimeButtonText}>
              {formatarDataHora(dataHoraAgendamento)}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tipo de Aula */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Tipo de Aula</Text>
          <View style={styles.buttonGroup}>
            {(['individual', 'dupla', 'trio', 'grupo'] as const).map((tipo) => (
              <TouchableOpacity
                key={tipo}
                style={[
                  styles.selectButton,
                  tipoAula === tipo && styles.selectButtonActive,
                ]}
                onPress={() => {
                  setTipoAula(tipo);
                  // Limpar seleção ao mudar tipo
                  setSelectedAlunos([]);
                }}
              >
                <Text
                  style={[
                    styles.selectButtonText,
                    tipoAula === tipo && styles.selectButtonTextActive,
                  ]}
                >
                  {tipo.charAt(0).toUpperCase() + tipo.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Aluno(s) - Select Dropdown */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>
            {tipoAula === 'individual' ? 'Aluno' : 'Alunos'}
          </Text>
          <TouchableOpacity
            style={styles.selectDropdown}
            onPress={() => setShowAlunoModal(true)}
          >
            <View style={styles.selectDropdownContent}>
              {selectedAlunos.length === 0 ? (
                <Text style={styles.selectDropdownPlaceholder}>
                  Selecione {tipoAula === 'individual' ? 'um aluno' : 'alunos'}
                </Text>
              ) : (
                <View style={styles.selectedAlunosContainer}>
                  {selectedAlunos.map((aluno) => (
                    <View key={aluno.id} style={styles.selectedAlunoBadge}>
                      <Text style={styles.selectedAlunoText}>{aluno.name}</Text>
                      <TouchableOpacity
                        onPress={() => toggleAlunoSelection(aluno)}
                        style={styles.removeBadgeButton}
                      >
                        <Ionicons name="close" size={14} color="#6D4AFF" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>
            <Ionicons name="chevron-down" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Local */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Local da Aula</Text>
          <View style={styles.localInputContainer}>
            <Ionicons name="location-outline" size={20} color="#6D4AFF" />
            <TextInput
              style={styles.localInput}
              placeholder="Ex: Quadra 1, Parque da Cidade..."
              placeholderTextColor="#9CA3AF"
              value={local}
              onChangeText={setLocal}
            />
          </View>
        </View>

        {/* Status */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Status</Text>
          <View style={styles.buttonGroup}>
            {(['normal', 'reposição'] as const).map((st) => (
              <TouchableOpacity
                key={st}
                style={[
                  styles.selectButton,
                  status === st && styles.selectButtonActive,
                ]}
                onPress={() => setStatus(st)}
              >
                <Text
                  style={[
                    styles.selectButtonText,
                    status === st && styles.selectButtonTextActive,
                  ]}
                >
                  {st.charAt(0).toUpperCase() + st.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Botão Agendar */}
        <TouchableOpacity
          style={[styles.agendarButton, agendando && styles.agendarButtonDisabled]}
          onPress={agendar}
          disabled={agendando}
        >
          {agendando ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Ionicons name="checkmark-circle-outline" size={20} color="#FFF" />
              <Text style={styles.agendarButtonText}>Agendar Aula</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Date Time Picker Modal */}
      <DatePickerModal
        visible={showDateTimePicker}
        initialDate={dataHoraAgendamento}
        onConfirm={(date) => {
          setDataHoraAgendamento(date);
          setShowDateTimePicker(false);
        }}
        onClose={() => setShowDateTimePicker(false)}
        showTime={true}  // ✅ Habilita seletor de horário!
      />

      {/* Aluno Selection Modal */}
      <Modal
        visible={showAlunoModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAlunoModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Selecione {tipoAula === 'individual' ? 'um aluno' : 'alunos'}
              </Text>
              <TouchableOpacity onPress={() => setShowAlunoModal(false)}>
                <Ionicons name="close" size={24} color="#6D4AFF" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={alunos}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.alunoItem}
                  onPress={() => toggleAlunoSelection(item)}
                >
                  <View
                    style={[
                      styles.checkbox,
                      selectedAlunos.some(a => a.id === item.id) && styles.checkboxActive,
                    ]}
                  >
                    {selectedAlunos.some(a => a.id === item.id) && (
                      <Ionicons name="checkmark" size={16} color="#FFF" />
                    )}
                  </View>
                  <Text style={styles.alunoItemText}>{item.name}</Text>
                </TouchableOpacity>
              )}
            />

            <TouchableOpacity
              style={styles.modalConfirmButton}
              onPress={() => setShowAlunoModal(false)}
            >
              <Text style={styles.modalConfirmButtonText}>Confirmar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  dateTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  dateTimeButtonText: {
    marginLeft: 12,
    fontSize: 14,
    fontWeight: '500',
    color: '#1F2937',
    flex: 1,
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  selectButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: '#FFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  selectButtonActive: {
    backgroundColor: '#6D4AFF',
    borderColor: '#6D4AFF',
  },
  selectButtonText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  selectButtonTextActive: {
    color: '#FFF',
  },
  selectDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  selectDropdownContent: {
    flex: 1,
  },
  selectDropdownPlaceholder: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  selectedAlunosContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectedAlunoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EDE9FE',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  selectedAlunoText: {
    fontSize: 12,
    color: '#6D4AFF',
    fontWeight: '500',
  },
  removeBadgeButton: {
    padding: 2,
  },
  localInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  localInput: {
    flex: 1,
    marginLeft: 8,
    paddingVertical: 12,
    fontSize: 14,
    color: '#1F2937',
  },
  agendarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6D4AFF',
    borderRadius: 8,
    paddingVertical: 14,
    marginTop: 20,
    marginBottom: 30,
    gap: 8,
  },
  agendarButtonDisabled: {
    opacity: 0.6,
  },
  agendarButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  alunoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkboxActive: {
    backgroundColor: '#6D4AFF',
    borderColor: '#6D4AFF',
  },
  alunoItemText: {
    fontSize: 14,
    color: '#1F2937',
    flex: 1,
  },
  modalConfirmButton: {
    backgroundColor: '#6D4AFF',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 16,
  },
  modalConfirmButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
  },
});
