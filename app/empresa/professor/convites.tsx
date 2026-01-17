// app/empresa/professor/convites.tsx
// Página unificada: Lista convites + Modal para criar novo convite

import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

const CATEGORIAS = ["Avançado", "Intermediário A", "Intermediário B", "Intermediário C", "Básico", "Iniciante"];
const TIPOS_AULA = ["Individual", "Dupla", "Grupo (3-4 alunos)", "Grupo (5+ alunos)"];

interface ConviteAula {
  id: string;
  professor_id: string;
  jogador_id?: string | null;
  data_aula: string; // DATE
  horario: string; // TIME
  local?: string;
  mensagem?: string;
  categorias?: string[];
  tipo_aula?: string;
  duracao?: number;
  preco?: number;
  descricao?: string;
  vagas_disponiveis?: number;
  vagas_total?: number;
  status: string;
  created_at: string;
  respondido_em?: string;
}

export default function ConvitesProfessorScreen() {
  const [loading, setLoading] = useState(true);
  const [convites, setConvites] = useState<ConviteAula[]>([]);
  const [filtro, setFiltro] = useState<"abertos" | "todos">("abertos");
  
  // Modal de criar convite
  const [modalVisible, setModalVisible] = useState(false);
  const [criando, setCriando] = useState(false);

  // Dados do formulário
  const [data, setData] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [local, setLocal] = useState("");
  const [categoriasSelecionadas, setCategoriasSelecionadas] = useState<string[]>([]);
  const [tipoAula, setTipoAula] = useState<string>("Individual");
  const [duracao, setDuracao] = useState("60");
  const [preco, setPreco] = useState("");
  const [descricao, setDescricao] = useState("");
  const [vagasDisponiveis, setVagasDisponiveis] = useState("1");

  useEffect(() => {
    carregarConvites();
  }, [filtro]);

  async function carregarConvites() {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      let query = supabase
        .from("convites_aula")
        .select("*")
        .eq("professor_id", user.id);

      if (filtro === "abertos") {
        query = query.eq("status", "aberto");
      }

      query = query.order("created_at", { ascending: false });

      const { data: convitesData, error } = await query;

      if (error) throw error;

      setConvites(convitesData || []);
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar os convites");
    } finally {
      setLoading(false);
    }
  }

  async function cancelarConvite(conviteId: string) {
    Alert.alert(
      "Cancelar Convite",
      "Tem certeza que deseja cancelar este convite?",
      [
        { text: "Não", style: "cancel" },
        {
          text: "Sim, cancelar",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("convites_aula")
                .update({ status: "cancelado" })
                .eq("id", conviteId);

              if (error) throw error;

              Alert.alert("Sucesso", "Convite cancelado");
              carregarConvites();
            } catch (error: any) {
              Alert.alert("Erro", "Não foi possível cancelar o convite");
            }
          },
        },
      ]
    );
  }

  function abrirModalCriar() {
    // Resetar formulário
    setData(new Date());
    setLocal("");
    setCategoriasSelecionadas([]);
    setTipoAula("Individual");
    setDuracao("60");
    setPreco("");
    setDescricao("");
    setVagasDisponiveis("1");
    setModalVisible(true);
  }

  function toggleCategoria(categoria: string) {
    if (categoriasSelecionadas.includes(categoria)) {
      setCategoriasSelecionadas(categoriasSelecionadas.filter((c) => c !== categoria));
    } else {
      setCategoriasSelecionadas([...categoriasSelecionadas, categoria]);
    }
  }

  function onDateChange(event: any, selectedDate?: Date) {
    setShowDatePicker(false);
    if (selectedDate) {
      setData(selectedDate);
    }
  }

  function onTimeChange(event: any, selectedTime?: Date) {
    setShowTimePicker(false);
    if (selectedTime) {
      const newDate = new Date(data);
      newDate.setHours(selectedTime.getHours());
      newDate.setMinutes(selectedTime.getMinutes());
      setData(newDate);
    }
  }

  async function handleCriarConvite() {
    // Validações
    if (!local.trim()) {
      Alert.alert("Erro", "Informe o local da aula");
      return;
    }

    if (categoriasSelecionadas.length === 0) {
      Alert.alert("Erro", "Selecione pelo menos uma categoria");
      return;
    }

    if (!preco.trim() || isNaN(Number(preco))) {
      Alert.alert("Erro", "Informe um preço válido");
      return;
    }

    if (data < new Date()) {
      Alert.alert("Erro", "A data não pode ser no passado");
      return;
    }

    setCriando(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }

      // Criar convite
      const dataAula = data.toISOString().split('T')[0]; // YYYY-MM-DD
      const horarioAula = `${data.getHours().toString().padStart(2, '0')}:${data.getMinutes().toString().padStart(2, '0')}:00`;

      const { data: aulaData, error } = await supabase
        .from("convites_aula")
        .insert({
          professor_id: user.id,
          jogador_id: null, // Convite aberto (não é para um jogador específico)
          data_aula: dataAula,
          horario: horarioAula,
          local,
          categorias: categoriasSelecionadas,
          tipo_aula: tipoAula,
          duracao: parseInt(duracao),
          preco: parseFloat(preco),
          descricao: descricao.trim() || null,
          vagas_disponiveis: parseInt(vagasDisponiveis),
          vagas_total: parseInt(vagasDisponiveis),
          status: "aberto",
        })
        .select()
        .single();

      if (error) {
        Alert.alert("Erro", error.message || "Não foi possível criar o convite");
        return;
      }

      // Buscar usuários das categorias selecionadas
      const { data: usuarios } = await supabase
        .from("profiles")
        .select("id, category, categoria")
        .or("tipo_conta.is.null,tipo_conta.neq.empresa");

      const usuariosFiltrados = usuarios?.filter((u) => {
        const catUsuario = u.category || u.categoria;
        return catUsuario && categoriasSelecionadas.includes(catUsuario);
      });

      // Enviar notificações
      if (usuariosFiltrados && usuariosFiltrados.length > 0) {
        const notificacoes = usuariosFiltrados.map((usuario) => ({
          user_id: usuario.id,
          tipo: "convite_aula",
          titulo: "Nova aula disponível! 🎾",
          mensagem: `${tipoAula} • ${formatDate(data)} às ${formatTime(data)} • ${local} • R$ ${parseFloat(preco).toFixed(2)}`,
          data: {
            convite_id: aulaData.id,
            professor_id: user.id,
            data_aula: dataAula,
            horario: horarioAula,
            preco: parseFloat(preco),
          },
        }));

        await supabase.from("notificacoes").insert(notificacoes);
      }

      Alert.alert(
        "Sucesso! 🎾",
        `Convite criado e enviado para ${usuariosFiltrados?.length || 0} alunos!`
      );

      setModalVisible(false);
      carregarConvites();
    } catch (err) {
      Alert.alert("Erro", "Ocorreu um erro inesperado");
    } finally {
      setCriando(false);
    }
  }

  function formatDate(date: Date) {
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }

  function formatTime(date: Date) {
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  }

  function formatarData(dataStr: string) {
    // Corrigir timezone: usar split ao invés de new Date(string)
    const [ano, mes, dia] = dataStr.split("-");
    const data = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia));
    return data.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function formatarHora(horarioStr: string) {
    // horarioStr vem como "HH:MM:SS"
    return horarioStr.substring(0, 5); // Retorna "HH:MM"
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "aberto":
        return "#10B981";
      case "fechado":
        return "#6B7280";
      case "cancelado":
        return "#EF4444";
      default:
        return "#9CA3AF";
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "aberto":
        return "Aberto";
      case "fechado":
        return "Fechado";
      case "cancelado":
        return "Cancelado";
      default:
        return status;
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meus Convites" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Meus Convites" subtitle="Gerencie seus convites de aula" showBack />

      {/* Filtros */}
      <View style={styles.filtrosContainer}>
        <TouchableOpacity
          style={[
            styles.filtroBtn,
            filtro === "abertos" && styles.filtroBtnActive,
          ]}
          onPress={() => setFiltro("abertos")}
        >
          <Text
            style={[
              styles.filtroBtnText,
              filtro === "abertos" && styles.filtroBtnTextActive,
            ]}
          >
            Abertos
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.filtroBtn,
            filtro === "todos" && styles.filtroBtnActive,
          ]}
          onPress={() => setFiltro("todos")}
        >
          <Text
            style={[
              styles.filtroBtnText,
              filtro === "todos" && styles.filtroBtnTextActive,
            ]}
          >
            Todos
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {convites.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="school-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Nenhum convite</Text>
            <Text style={styles.emptyText}>
              {filtro === "abertos"
                ? "Você não tem convites abertos no momento"
                : "Você ainda não criou nenhum convite"}
            </Text>
          </View>
        ) : (
          convites.map((convite) => (
            <View key={convite.id} style={styles.conviteCard}>
              {/* Header */}
              <View style={styles.conviteHeader}>
                <View style={styles.conviteHeaderLeft}>
                  <Ionicons name="school-outline" size={24} color="#6D4AFF" />
                <View style={styles.conviteHeaderInfo}>
                  <Text style={styles.conviteTipo}>{convite.tipo_aula || "Aula"}</Text>
                  {convite.duracao && (
                    <Text style={styles.conviteDuracao}>{convite.duracao} min</Text>
                  )}
                </View>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(convite.status) },
                  ]}
                >
                  <Text style={styles.statusText}>
                    {getStatusLabel(convite.status)}
                  </Text>
                </View>
              </View>

              {/* Info */}
              <View style={styles.conviteInfo}>
                <View style={styles.conviteInfoRow}>
                  <Ionicons name="calendar-outline" size={16} color="#6B7280" />
                  <Text style={styles.conviteInfoText}>
                    {formatarData(convite.data_aula)} às {formatarHora(convite.horario)}
                  </Text>
                </View>
                {convite.local && (
                  <View style={styles.conviteInfoRow}>
                    <Ionicons name="location-outline" size={16} color="#6B7280" />
                    <Text style={styles.conviteInfoText}>{convite.local}</Text>
                  </View>
                )}
                {convite.preco && (
                  <View style={styles.conviteInfoRow}>
                    <Ionicons name="cash-outline" size={16} color="#6B7280" />
                    <Text style={styles.conviteInfoText}>
                      R$ {convite.preco.toFixed(2)}
                    </Text>
                  </View>
                )}
                {convite.vagas_disponiveis !== undefined && (
                  <View style={styles.conviteInfoRow}>
                    <Ionicons name="people-outline" size={16} color="#6B7280" />
                    <Text style={styles.conviteInfoText}>
                      {convite.vagas_disponiveis} vagas disponíveis
                    </Text>
                  </View>
                )}
              </View>

              {/* Categorias */}
              {convite.categorias && convite.categorias.length > 0 && (
                <View style={styles.conviteCategorias}>
                  {convite.categorias.map((cat) => (
                    <View key={cat} style={styles.categoriaTag}>
                      <Text style={styles.categoriaTagText}>{cat}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Ações */}
              {convite.status === "aberto" && (
                <View style={styles.conviteActions}>
                  <TouchableOpacity
                    style={styles.btnVerInscritos}
                    onPress={() => router.push(`/empresa/professor/convites/${convite.id}`)}
                  >
                    <Ionicons name="people-outline" size={20} color="#6D4AFF" />
                    <Text style={styles.btnVerInscritosText}>Ver Inscritos</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.btnCancelar}
                    onPress={() => cancelarConvite(convite.id)}
                  >
                    <Ionicons name="close-circle-outline" size={20} color="#EF4444" />
                    <Text style={styles.btnCancelarText}>Cancelar</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>

      {/* Botão Flutuante */}
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={abrirModalCriar}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="#FFF" />
      </TouchableOpacity>

      {/* Modal - Criar Convite */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Ionicons name="close" size={28} color="#1F2937" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Criar Convite</Text>
            <View style={{ width: 28 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            {/* Info Card */}
            <View style={styles.infoCard}>
              <Ionicons name="school-outline" size={32} color="#7D3CFF" />
              <Text style={styles.infoText}>
                Seu convite será enviado para alunos das categorias selecionadas!
              </Text>
            </View>

            {/* Data e Hora */}
            <View style={styles.section}>
              <Text style={styles.label}>Data e Hora *</Text>
              <View style={styles.dateTimeContainer}>
                <TouchableOpacity
                  style={styles.dateTimeButton}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                  <Text style={styles.dateTimeText}>{formatDate(data)}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.dateTimeButton}
                  onPress={() => setShowTimePicker(true)}
                >
                  <Ionicons name="time-outline" size={20} color="#7D3CFF" />
                  <Text style={styles.dateTimeText}>{formatTime(data)}</Text>
                </TouchableOpacity>
              </View>

              {showDatePicker && (
                <DateTimePicker
                  value={data}
                  mode="date"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={onDateChange}
                  minimumDate={new Date()}
                />
              )}

              {showTimePicker && (
                <DateTimePicker
                  value={data}
                  mode="time"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={onTimeChange}
                />
              )}
            </View>

            {/* Local */}
            <View style={styles.section}>
              <Text style={styles.label}>Local *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Clube de Tênis Central"
                value={local}
                onChangeText={setLocal}
              />
            </View>

            {/* Tipo de Aula */}
            <View style={styles.section}>
              <Text style={styles.label}>Tipo de Aula *</Text>
              <View style={styles.tiposContainer}>
                {TIPOS_AULA.map((tipo) => (
                  <TouchableOpacity
                    key={tipo}
                    style={[
                      styles.tipoChip,
                      tipoAula === tipo && styles.tipoChipActive,
                    ]}
                    onPress={() => setTipoAula(tipo)}
                  >
                    <Text
                      style={[
                        styles.tipoText,
                        tipoAula === tipo && styles.tipoTextActive,
                      ]}
                    >
                      {tipo}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Duração e Preço */}
            <View style={styles.row}>
              <View style={[styles.section, { flex: 1 }]}>
                <Text style={styles.label}>Duração (min) *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="60"
                  value={duracao}
                  onChangeText={setDuracao}
                  keyboardType="number-pad"
                />
              </View>

              <View style={[styles.section, { flex: 1 }]}>
                <Text style={styles.label}>Preço (R$) *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="100.00"
                  value={preco}
                  onChangeText={setPreco}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {/* Vagas */}
            <View style={styles.section}>
              <Text style={styles.label}>Vagas Disponíveis *</Text>
              <TextInput
                style={styles.input}
                placeholder="1"
                value={vagasDisponiveis}
                onChangeText={setVagasDisponiveis}
                keyboardType="number-pad"
              />
            </View>

            {/* Categorias */}
            <View style={styles.section}>
              <Text style={styles.label}>Categorias Aceitas *</Text>
              <View style={styles.categoriasContainer}>
                {CATEGORIAS.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoriaChip,
                      categoriasSelecionadas.includes(cat) &&
                        styles.categoriaChipActive,
                    ]}
                    onPress={() => toggleCategoria(cat)}
                  >
                    <Text
                      style={[
                        styles.categoriaText,
                        categoriasSelecionadas.includes(cat) &&
                          styles.categoriaTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Descrição */}
            <View style={styles.section}>
              <Text style={styles.label}>Descrição (opcional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Detalhes sobre a aula..."
                value={descricao}
                onChangeText={setDescricao}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>

            {/* Botão Criar */}
            <TouchableOpacity
              style={[styles.button, criando && styles.buttonDisabled]}
              onPress={handleCriarConvite}
              disabled={criando}
            >
              {criando ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={24} color="#FFF" />
                  <Text style={styles.buttonText}>Criar Convite</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  filtrosContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  filtroBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
    alignItems: "center",
  },
  filtroBtnActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  filtroBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  filtroBtnTextActive: {
    color: "#FFF",
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
    paddingHorizontal: 40,
  },
  conviteCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  conviteHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  conviteHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  conviteHeaderInfo: {
    marginLeft: 12,
    flex: 1,
  },
  conviteTipo: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  conviteDuracao: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFF",
  },
  conviteInfo: {
    gap: 8,
    marginBottom: 12,
  },
  conviteInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  conviteInfoText: {
    fontSize: 14,
    color: "#6B7280",
    flex: 1,
  },
  conviteCategorias: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  categoriaTag: {
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  categoriaTagText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  conviteActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  btnVerInscritos: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E0D7FF",
    backgroundColor: "#F5F3FF",
  },
  btnVerInscritosText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  btnCancelar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FEE2E2",
    backgroundColor: "#FEF2F2",
  },
  btnCancelarText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#EF4444",
  },
  floatingButton: {
    position: "absolute",
    bottom: 30,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#6D4AFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#6D4AFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalContent: {
    padding: 20,
    paddingBottom: 40,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: "#111827",
  },
  textArea: {
    minHeight: 100,
    paddingTop: 12,
  },
  dateTimeContainer: {
    flexDirection: "row",
    gap: 12,
  },
  dateTimeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    padding: 12,
  },
  dateTimeText: {
    fontSize: 16,
    color: "#111827",
  },
  tiposContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tipoChip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
  },
  tipoChipActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  tipoText: {
    fontSize: 14,
    color: "#6B7280",
  },
  tipoTextActive: {
    color: "#FFF",
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  categoriasContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoriaChip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
  },
  categoriaChipActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  categoriaText: {
    fontSize: 14,
    color: "#6B7280",
  },
  categoriaTextActive: {
    color: "#FFF",
    fontWeight: "600",
  },
  button: {
    backgroundColor: "#6D4AFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 8,
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
