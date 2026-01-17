// app/empresa/professor/clinicas.tsx
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  TextInput,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { useRouter } from "expo-router";
import AppHeader from "@/components/AppHeader";
import DateTimePicker from "@react-native-community/datetimepicker";

interface Clinica {
  id: string;
  professor_id: string;
  titulo: string;
  descricao: string | null;
  data_hora: string;
  duracao_minutos: number;
  localizacao: string;
  nivel_minimo: string;
  nivel_maximo: string;
  vagas_total: number;
  vagas_disponiveis: number;
  preco: number;
  status: string;
  created_at: string;
  updated_at: string;
}

const CATEGORIAS = [
  "Iniciante",
  "Básico",
  "Intermediário C",
  "Intermediário B",
  "Intermediário A",
  "Avançado",
];

export default function MinhasClinicasScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [clinicas, setClinicas] = useState<Clinica[]>([]);
  const [filteredClinicas, setFilteredClinicas] = useState<Clinica[]>([]);
  const [filtro, setFiltro] = useState<"abertas" | "todas">("abertas");
  const [modalVisible, setModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Estados do formulário
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [dataHora, setDataHora] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [duracaoMinutos, setDuracaoMinutos] = useState("60");
  const [localizacao, setLocalizacao] = useState("");
  const [nivelMinimo, setNivelMinimo] = useState("Iniciante");
  const [nivelMaximo, setNivelMaximo] = useState("Avançado");
  const [vagasTotal, setVagasTotal] = useState("10");
  const [preco, setPreco] = useState("");

  useEffect(() => {
    loadClinicas();
  }, []);

  useEffect(() => {
    filterClinicas();
  }, [clinicas, filtro]);

  async function loadClinicas() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("clinicas")
        .select("*")
        .eq("professor_id", user.id)
        .order("data_hora", { ascending: false });

      if (error) throw error;
      setClinicas(data || []);
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar as clínicas");
    } finally {
      setLoading(false);
    }
  }

  function filterClinicas() {
    if (filtro === "abertas") {
      setFilteredClinicas(clinicas.filter((c) => c.status === "aberta"));
    } else {
      setFilteredClinicas(clinicas);
    }
  }

  async function handleCriarClinica() {
    // Validações
    if (!titulo.trim()) {
      Alert.alert("Atenção", "Informe o título da clínica");
      return;
    }
    if (!localizacao.trim()) {
      Alert.alert("Atenção", "Informe a localização");
      return;
    }
    if (!preco.trim()) {
      Alert.alert("Atenção", "Informe o preço");
      return;
    }
    if (!duracaoMinutos.trim()) {
      Alert.alert("Atenção", "Informe a duração");
      return;
    }

    setSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      const { error } = await supabase.from("clinicas").insert({
        professor_id: user.id,
        titulo: titulo.trim(),
        descricao: descricao.trim() || null,
        data_hora: dataHora.toISOString(),
        duracao_minutos: parseInt(duracaoMinutos),
        localizacao: localizacao.trim(),
        nivel_minimo: nivelMinimo,
        nivel_maximo: nivelMaximo,
        vagas_total: parseInt(vagasTotal),
        vagas_disponiveis: parseInt(vagasTotal),
        preco: parseFloat(preco),
        status: "aberta",
      });

      if (error) throw error;

      Alert.alert("Sucesso", "Clínica criada com sucesso!");
      setModalVisible(false);
      resetForm();
      loadClinicas();
    } catch (error: any) {
      Alert.alert("Erro", error.message || "Não foi possível criar a clínica");
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setTitulo("");
    setDescricao("");
    setDataHora(new Date());
    setDuracaoMinutos("60");
    setLocalizacao("");
    setNivelMinimo("Iniciante");
    setNivelMaximo("Avançado");
    setVagasTotal("10");
    setPreco("");
  }

  async function handleCancelarClinica(id: string) {
    Alert.alert(
      "Cancelar Clínica",
      "Tem certeza que deseja cancelar esta clínica?",
      [
        { text: "Não", style: "cancel" },
        {
          text: "Sim, cancelar",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("clinicas")
                .update({ status: "cancelada" })
                .eq("id", id);

              if (error) throw error;
              loadClinicas();
            } catch (error: any) {
              Alert.alert("Erro", "Não foi possível cancelar a clínica");
            }
          },
        },
      ]
    );
  }

  function getStatusBadgeColor(status: string) {
    switch (status) {
      case "aberta":
        return { bg: "#DCFCE7", text: "#166534" };
      case "fechada":
        return { bg: "#FEE2E2", text: "#991B1B" };
      case "cancelada":
        return { bg: "#F3F4F6", text: "#6B7280" };
      default:
        return { bg: "#F3F4F6", text: "#6B7280" };
    }
  }

  function getStatusText(status: string) {
    switch (status) {
      case "aberta":
        return "Aberta";
      case "fechada":
        return "Fechada";
      case "cancelada":
        return "Cancelada";
      default:
        return status;
    }
  }

  function renderClinicaCard({ item }: { item: Clinica }) {
    const statusColors = getStatusBadgeColor(item.status);
    const dataHoraFormatted = new Date(item.data_hora).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    return (
      <View style={styles.card}>
        {/* Header com titulo e status */}
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{item.titulo}</Text>
          <View style={[styles.statusBadge, { backgroundColor: statusColors.bg }]}>
            <Text style={[styles.statusText, { color: statusColors.text }]}>
              {getStatusText(item.status)}
            </Text>
          </View>
        </View>

        {/* Descrição */}
        {item.descricao && (
          <Text style={styles.descricao} numberOfLines={2}>
            {item.descricao}
          </Text>
        )}

        {/* Informações */}
        <View style={styles.infoRow}>
          <Ionicons name="calendar-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>{dataHoraFormatted}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="time-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>{item.duracao_minutos} minutos</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>{item.localizacao}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="trophy-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>
            {item.nivel_minimo} - {item.nivel_maximo}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="people-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>
            {item.vagas_disponiveis} de {item.vagas_total} vagas disponíveis
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="cash-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>R$ {item.preco.toFixed(2)}</Text>
        </View>

        {/* Ações */}
        {item.status === "aberta" && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => router.push(`/empresa/professor/clinicas/${item.id}` as any)}
            >
              <Ionicons name="people" size={18} color="#6D4AFF" />
              <Text style={styles.actionButtonText}>Ver Inscritos</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.cancelButton]}
              onPress={() => handleCancelarClinica(item.id)}
            >
              <Ionicons name="close-circle" size={18} color="#DC2626" />
              <Text style={[styles.actionButtonText, styles.cancelButtonText]}>
                Cancelar
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  function renderModalCriarClinica() {
    return (
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          {/* Header do Modal */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Nova Clínica</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Ionicons name="close" size={28} color="#1F2937" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            {/* Título */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Título da Clínica *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Clínica de Forehand"
                value={titulo}
                onChangeText={setTitulo}
              />
            </View>

            {/* Descrição */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Descrição (opcional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Descreva os objetivos e conteúdo da clínica"
                value={descricao}
                onChangeText={setDescricao}
                multiline
                numberOfLines={4}
              />
            </View>

            {/* Data e Hora */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Data *</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Text style={styles.dateButtonText}>
                  {dataHora.toLocaleDateString("pt-BR")}
                </Text>
                <Ionicons name="calendar-outline" size={20} color="#6B7280" />
              </TouchableOpacity>
              {showDatePicker && (
                <DateTimePicker
                  value={dataHora}
                  mode="date"
                  display="default"
                  onChange={(event, date) => {
                    setShowDatePicker(false);
                    if (date) setDataHora(date);
                  }}
                />
              )}
            </View>

            {/* Horário */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Horário *</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowTimePicker(true)}
              >
                <Text style={styles.dateButtonText}>
                  {dataHora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                </Text>
                <Ionicons name="time-outline" size={20} color="#6B7280" />
              </TouchableOpacity>
              {showTimePicker && (
                <DateTimePicker
                  value={dataHora}
                  mode="time"
                  display="default"
                  onChange={(event, date) => {
                    setShowTimePicker(false);
                    if (date) setDataHora(date);
                  }}
                />
              )}
            </View>

            {/* Duração */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Duração (minutos) *</Text>
              <TextInput
                style={styles.input}
                placeholder="60"
                value={duracaoMinutos}
                onChangeText={setDuracaoMinutos}
                keyboardType="number-pad"
              />
            </View>

            {/* Localização */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Localização *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Clube Barra da Tijuca"
                value={localizacao}
                onChangeText={setLocalizacao}
              />
            </View>

            {/* Nível Mínimo */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Nível Mínimo *</Text>
              <View style={styles.chipContainer}>
                {CATEGORIAS.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.chip,
                      nivelMinimo === cat && styles.chipSelected,
                    ]}
                    onPress={() => setNivelMinimo(cat)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        nivelMinimo === cat && styles.chipTextSelected,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Nível Máximo */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Nível Máximo *</Text>
              <View style={styles.chipContainer}>
                {CATEGORIAS.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.chip,
                      nivelMaximo === cat && styles.chipSelected,
                    ]}
                    onPress={() => setNivelMaximo(cat)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        nivelMaximo === cat && styles.chipTextSelected,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Vagas */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Vagas Totais *</Text>
              <TextInput
                style={styles.input}
                placeholder="10"
                value={vagasTotal}
                onChangeText={setVagasTotal}
                keyboardType="number-pad"
              />
            </View>

            {/* Preço */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Preço (R$) *</Text>
              <TextInput
                style={styles.input}
                placeholder="150.00"
                value={preco}
                onChangeText={setPreco}
                keyboardType="decimal-pad"
              />
            </View>

            {/* Botão Criar */}
            <TouchableOpacity
              style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
              onPress={handleCriarClinica}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.submitButtonText}>Criar Clínica</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Minhas Clínicas" subtitle="Gerencie suas clínicas" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Minhas Clínicas" subtitle="Gerencie suas clínicas" showBack />

      {/* Filtros */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterButton, filtro === "abertas" && styles.filterButtonActive]}
          onPress={() => setFiltro("abertas")}
        >
          <Text
            style={[
              styles.filterButtonText,
              filtro === "abertas" && styles.filterButtonTextActive,
            ]}
          >
            Abertas
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterButton, filtro === "todas" && styles.filterButtonActive]}
          onPress={() => setFiltro("todas")}
        >
          <Text
            style={[
              styles.filterButtonText,
              filtro === "todas" && styles.filterButtonTextActive,
            ]}
          >
            Todas
          </Text>
        </TouchableOpacity>
      </View>

      {/* Lista de Clínicas */}
      {filteredClinicas.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="calendar-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyText}>
            {filtro === "abertas"
              ? "Você não tem clínicas abertas"
              : "Você ainda não criou nenhuma clínica"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredClinicas}
          renderItem={renderClinicaCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Botão Flutuante */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="#FFF" />
      </TouchableOpacity>

      {/* Modal de Criar Clínica */}
      {renderModalCriarClinica()}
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
  filterContainer: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
  },
  filterButtonActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  filterButtonTextActive: {
    color: "#FFF",
  },
  listContent: {
    padding: 20,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginRight: 12,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  descricao: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#6B7280",
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  cancelButton: {
    backgroundColor: "#FEE2E2",
  },
  cancelButtonText: {
    color: "#DC2626",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 16,
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 20,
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
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  formGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: "#1F2937",
    backgroundColor: "#FFF",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  dateButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFF",
  },
  dateButtonText: {
    fontSize: 16,
    color: "#1F2937",
  },
  chipContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  chipSelected: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  chipText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#6B7280",
  },
  chipTextSelected: {
    color: "#FFF",
  },
  submitButton: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
    marginBottom: 40,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
