// app/empresa/academia/horarios.tsx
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
import DateTimePicker from "@react-native-community/datetimepicker";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

interface Quadra {
  id: string;
  nome: string;
}

interface Bloqueio {
  id: string;
  quadra_id: string;
  data: string;
  horario: string;
  motivo: string;
  quadra_nome?: string;
}

const HORARIOS = [
  "06:00", "07:00", "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00", "22:00", "23:00"
];

export default function GestaoHorariosScreen() {
  const [loading, setLoading] = useState(true);
  const [quadras, setQuadras] = useState<Quadra[]>([]);
  const [bloqueios, setBloqueios] = useState<Bloqueio[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  
  // Form bloqueio
  const [quadraSelecionada, setQuadraSelecionada] = useState("");
  const [dataBloqueio, setDataBloqueio] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [horarioSelecionado, setHorarioSelecionado] = useState("");
  const [motivo, setMotivo] = useState("");

  useEffect(() => {
    carregarDados();
  }, []);

  async function carregarDados() {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      // Carregar quadras
      const { data: quadrasData, error: quadrasError } = await supabase
        .from("quadras")
        .select("id, nome")
        .eq("academia_id", user.id)
        .eq("ativa", true)
        .order("nome");

      if (quadrasError) throw quadrasError;
      setQuadras(quadrasData || []);

      // Carregar bloqueios futuros
      const hoje = new Date().toISOString().split("T")[0];
      const { data: bloqueiosData, error: bloqueiosError } = await supabase
        .from("bloqueios_horarios")
        .select(`
          *,
          quadras!inner(nome, academia_id)
        `)
        .eq("quadras.academia_id", user.id)
        .gte("data", hoje)
        .order("data")
        .order("horario");

      if (bloqueiosError) throw bloqueiosError;

      const bloqueiosFormatados = (bloqueiosData || []).map((b: any) => ({
        id: b.id,
        quadra_id: b.quadra_id,
        data: b.data,
        horario: b.horario,
        motivo: b.motivo || "Bloqueado",
        quadra_nome: b.quadras?.nome || "Quadra",
      }));

      setBloqueios(bloqueiosFormatados);
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar os dados");
    } finally {
      setLoading(false);
    }
  }

  async function criarBloqueio() {
    if (!quadraSelecionada || !horarioSelecionado) {
      Alert.alert("Atenção", "Selecione a quadra e o horário");
      return;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Formatar data para YYYY-MM-DD
      const dataFormatada = dataBloqueio.toISOString().split("T")[0];

      const { error } = await supabase.from("bloqueios_horarios").insert({
        created_by: user.id,
        quadra_id: quadraSelecionada,
        data: dataFormatada,
        horario: horarioSelecionado,
        motivo: motivo || "Bloqueado",
      });

      if (error) throw error;

      Alert.alert("Sucesso", "Horário bloqueado com sucesso!");
      setModalVisible(false);
      limparForm();
      carregarDados();
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível bloquear o horário");
    }
  }

  async function removerBloqueio(bloqueioId: string) {
    Alert.alert(
      "Confirmar",
      "Deseja desbloquear este horário?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Desbloquear",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("bloqueios_horarios")
                .delete()
                .eq("id", bloqueioId);

              if (error) throw error;

              Alert.alert("Sucesso", "Horário desbloqueado!");
              carregarDados();
            } catch (error: any) {
              Alert.alert("Erro", "Não foi possível desbloquear");
            }
          },
        },
      ]
    );
  }

  function limparForm() {
    setQuadraSelecionada("");
    setDataBloqueio(new Date());
    setHorarioSelecionado("");
    setMotivo("");
  }

  function formatarData(data: Date): string {
    return data.toLocaleDateString("pt-BR");
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Gestão de Horários" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Gestão de Horários" showBack />

      <ScrollView style={styles.scrollView}>
        {/* Botão Bloquear Horário */}
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="lock-closed" size={20} color="#FFF" />
          <Text style={styles.addButtonText}>Bloquear Horário</Text>
        </TouchableOpacity>

        {/* Lista de Bloqueios */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Horários Bloqueados</Text>

          {bloqueios.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={48} color="#9CA3AF" />
              <Text style={styles.emptyText}>Nenhum horário bloqueado</Text>
            </View>
          ) : (
            bloqueios.map((bloqueio) => (
              <View key={bloqueio.id} style={styles.bloqueioCard}>
                <View style={styles.bloqueioInfo}>
                  <Text style={styles.bloqueioQuadra}>{bloqueio.quadra_nome}</Text>
                  <View style={styles.bloqueioDetalhes}>
                    <View style={styles.bloqueioRow}>
                      <Ionicons name="calendar" size={16} color="#6B7280" />
                      <Text style={styles.bloqueioText}>
                        {new Date(bloqueio.data + "T00:00:00").toLocaleDateString("pt-BR")}
                      </Text>
                    </View>
                    <View style={styles.bloqueioRow}>
                      <Ionicons name="time" size={16} color="#6B7280" />
                      <Text style={styles.bloqueioText}>{bloqueio.horario}</Text>
                    </View>
                  </View>
                  {bloqueio.motivo && (
                    <Text style={styles.bloqueioMotivo}>Motivo: {bloqueio.motivo}</Text>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => removerBloqueio(bloqueio.id)}
                >
                  <Ionicons name="trash-outline" size={20} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Modal Bloquear Horário */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Bloquear Horário</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Seletor de Quadra */}
              <Text style={styles.label}>Quadra *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quadrasScroll}>
                {quadras.map((quadra) => (
                  <TouchableOpacity
                    key={quadra.id}
                    style={[
                      styles.quadraChip,
                      quadraSelecionada === quadra.id && styles.quadraChipSelected,
                    ]}
                    onPress={() => setQuadraSelecionada(quadra.id)}
                  >
                    <Text
                      style={[
                        styles.quadraChipText,
                        quadraSelecionada === quadra.id && styles.quadraChipTextSelected,
                      ]}
                    >
                      {quadra.nome}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Seletor de Data */}
              <Text style={styles.label}>Data *</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar" size={20} color="#6D4AFF" />
                <Text style={styles.dateButtonText}>{formatarData(dataBloqueio)}</Text>
              </TouchableOpacity>

              {showDatePicker && (
                <DateTimePicker
                  value={dataBloqueio}
                  mode="date"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(event, selectedDate) => {
                    setShowDatePicker(Platform.OS === "ios");
                    if (selectedDate) {
                      setDataBloqueio(selectedDate);
                    }
                  }}
                  minimumDate={new Date()}
                />
              )}

              {/* Seletor de Horário */}
              <Text style={styles.label}>Horário *</Text>
              <View style={styles.horariosGrid}>
                {HORARIOS.map((hora) => (
                  <TouchableOpacity
                    key={hora}
                    style={[
                      styles.horarioChip,
                      horarioSelecionado === hora && styles.horarioChipSelected,
                    ]}
                    onPress={() => setHorarioSelecionado(hora)}
                  >
                    <Text
                      style={[
                        styles.horarioChipText,
                        horarioSelecionado === hora && styles.horarioChipTextSelected,
                      ]}
                    >
                      {hora}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Motivo */}
              <Text style={styles.label}>Motivo (opcional)</Text>
              <TextInput
                style={styles.textArea}
                placeholder="Ex: Manutenção, Evento privado..."
                value={motivo}
                onChangeText={setMotivo}
                multiline
                numberOfLines={3}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmButton}
                onPress={criarBloqueio}
              >
                <Text style={styles.confirmButtonText}>Bloquear</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    margin: 16,
    padding: 16,
    borderRadius: 12,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  section: {
    backgroundColor: "#FFF",
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  emptyState: {
    alignItems: "center",
    padding: 32,
  },
  emptyText: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 8,
  },
  bloqueioCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FEF2F2",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#FEE2E2",
  },
  bloqueioInfo: {
    flex: 1,
  },
  bloqueioQuadra: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  bloqueioDetalhes: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 4,
  },
  bloqueioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  bloqueioText: {
    fontSize: 14,
    color: "#6B7280",
  },
  bloqueioMotivo: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 4,
    fontStyle: "italic",
  },
  deleteButton: {
    padding: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  modalBody: {
    padding: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
    marginTop: 16,
  },
  quadrasScroll: {
    marginBottom: 8,
  },
  quadraChip: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 2,
    borderColor: "transparent",
  },
  quadraChipSelected: {
    backgroundColor: "#EDE9FE",
    borderColor: "#6D4AFF",
  },
  quadraChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  quadraChipTextSelected: {
    color: "#6D4AFF",
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F9FAFB",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dateButtonText: {
    fontSize: 16,
    color: "#111827",
    fontWeight: "600",
  },
  horariosGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  horarioChip: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "transparent",
    minWidth: 70,
    alignItems: "center",
  },
  horarioChipSelected: {
    backgroundColor: "#EDE9FE",
    borderColor: "#6D4AFF",
  },
  horarioChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  horarioChipTextSelected: {
    color: "#6D4AFF",
  },
  textArea: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 12,
    fontSize: 14,
    color: "#111827",
    textAlignVertical: "top",
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  cancelButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6B7280",
  },
  confirmButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#6D4AFF",
    alignItems: "center",
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
