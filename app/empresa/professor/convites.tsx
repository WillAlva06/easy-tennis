// app/empresa/professor/convites.tsx
// Página unificada: Lista convites + Modal para criar novo convite

import { Ionicons } from "@expo/vector-icons";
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
import DatePickerModal from "../../../components/DatePickerModal";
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

  // DatePickerModal já gerencia data e hora, não precisa dessas funções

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

            {/* Data e Hora - Usando DatePickerModal */}
            <View style={styles.section}>
              <Text style={styles.label}>Data e Hora *</Text>
              <TouchableOpacity
                style={styles.dateTimeButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                <Text style={styles.dateTimeText}>
                  {formatDate(data)} {formatTime(data)}
                </Text>
              </TouchableOpacity>
              <DatePickerModal
                visible={showDatePicker}
                onClose={() => setShowDatePicker(false)}
                onConfirm={(selectedDate) => {
                  setData(selectedDate);
                  setShowDatePicker(false);
                }}
                initialDate={data}
                minimumDate={new Date()}
                showTime={true}
              />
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

            {/* Duração */}
            <View style={styles.section}>
              <Text style={styles.label}>Duração (minutos) *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 60"
                keyboardType="numeric"
                value={duracao}
                onChangeText={setDuracao}
              />
            </View>

            {/* Preço */}
            <View style={styles.section}>
              <Text style={styles.label}>Preço (R$) *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 100.00"
                keyboardType="decimal-pad"
                value={preco}
                onChangeText={setPreco}
              />
            </View>

            {/* Categorias */}
            <View style={styles.section}>
              <Text style={styles.label}>Categorias *</Text>
              <View style={styles.categoriasContainer}>
                {CATEGORIAS.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoriaChip,
                      categoriasSelecionadas.includes(cat) && styles.categoriaChipActive,
                    ]}
                    onPress={() => toggleCategoria(cat)}
                  >
                    <Text
                      style={[
                        styles.categoriaChipText,
                        categoriasSelecionadas.includes(cat) && styles.categoriaChipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Vagas */}
            <View style={styles.section}>
              <Text style={styles.label}>Vagas Disponíveis *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 4"
                keyboardType="numeric"
                value={vagasDisponiveis}
                onChangeText={setVagasDisponiveis}
              />
            </View>

            {/* Descrição */}
            <View style={styles.section}>
              <Text style={styles.label}>Descrição (opcional)</Text>
              <TextInput
                style={[styles.input, styles.inputMultiline]}
                placeholder="Adicione detalhes sobre a aula..."
                multiline
                numberOfLines={4}
                value={descricao}
                onChangeText={setDescricao}
              />
            </View>

            {/* Botão Criar */}
            <TouchableOpacity
              style={[styles.btnCriar, criando && styles.btnCriarDisabled]}
              onPress={handleCriarConvite}
              disabled={criando}
            >
              {criando ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="add-circle" size={20} color="#FFF" />
                  <Text style={styles.btnCriarText}>Criar Convite</Text>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  filtroBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  filtroBtnActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  filtroBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    textAlign: "center",
  },
  filtroBtnTextActive: {
    color: "#FFF",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 8,
    textAlign: "center",
  },
  conviteCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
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
    gap: 12,
    flex: 1,
  },
  conviteHeaderInfo: {
    flex: 1,
  },
  conviteTipo: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  conviteDuracao: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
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
    fontSize: 13,
    color: "#6B7280",
  },
  conviteCategorias: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  categoriaTag: {
    backgroundColor: "#F3E8FF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoriaTagText: {
    fontSize: 12,
    color: "#6D4AFF",
    fontWeight: "500",
  },
  conviteActions: {
    flexDirection: "row",
    gap: 8,
  },
  btnVerInscritos: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#6D4AFF",
    gap: 6,
  },
  btnVerInscritosText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  btnCancelar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#EF4444",
    gap: 6,
  },
  btnCancelarText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#EF4444",
  },
  floatingButton: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#6D4AFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  infoCard: {
    backgroundColor: "#F3E8FF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    alignItems: "center",
    gap: 12,
  },
  infoText: {
    fontSize: 14,
    color: "#6D4AFF",
    fontWeight: "500",
    textAlign: "center",
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: "#FFF",
  },
  inputMultiline: {
    paddingVertical: 12,
    textAlignVertical: "top",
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
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#FFF",
  },
  dateTimeText: {
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "500",
  },
  tiposContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tipoChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
  },
  tipoChipActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  tipoText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#6B7280",
  },
  tipoTextActive: {
    color: "#FFF",
  },
  categoriasContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoriaChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
  },
  categoriaChipActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  categoriaChipText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#6B7280",
  },
  categoriaChipTextActive: {
    color: "#FFF",
  },
  btnCriar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1b0089",
    borderRadius: 8,
    paddingVertical: 14,
    marginTop: 8,
    marginBottom: 24,
    gap: 8,
  },
  btnCriarDisabled: {
    opacity: 0.6,
  },
  btnCriarText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
});
