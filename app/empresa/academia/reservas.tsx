import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

interface Quadra {
  id: string;
  nome: string;
}

interface Reserva {
  id: string;
  quadra_id: string;
  user_id: string;
  jogador_nome: string;
  jogador_telefone: string;
  data: string;
  horario: string;
  valor: number;
  status: string;
  created_at: string;
}

interface HorarioGrade {
  hora: string;
  reserva: Reserva | null;
  status: "livre" | "pendente" | "confirmada" | "cancelada" | "bloqueado";
}

export default function GerenciarReservasScreen() {
  const [quadras, setQuadras] = useState<Quadra[]>([]);
  const [quadraSelecionada, setQuadraSelecionada] = useState<string>("");
  const [dataSelecionada, setDataSelecionada] = useState(new Date());
  const [grade, setGrade] = useState<HorarioGrade[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [modalVisible, setModalVisible] = useState(false);
  const [reservaSelecionada, setReservaSelecionada] = useState<Reserva | null>(null);

  useEffect(() => {
    carregarQuadras();
  }, []);

  useEffect(() => {
    if (quadraSelecionada) {
      carregarGrade();
    }
  }, [quadraSelecionada, dataSelecionada]);

  async function carregarQuadras() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("quadras")
        .select("id, nome")
        .eq("empresa_id", user.id)
        .eq("ativa", true)
        .order("nome");

      if (error) throw error;

      if (data && data.length > 0) {
        setQuadras(data);
        setQuadraSelecionada(data[0].id);
      }
    } catch (error) {
    } finally {
      setLoading(false);
    }
  }

  async function carregarGrade() {
    try {
      const dataStr = dataSelecionada.toISOString().split("T")[0];

      // Buscar reservas
      const { data: reservas, error: errorReservas } = await supabase
        .from("reservas")
        .select(`
          id,
          quadra_id,
          user_id,
          data,
          horario,
          valor,
          status,
          created_at,
          profiles!reservas_user_id_fkey (
            name,
            telefone
          )
        `)
        .eq("quadra_id", quadraSelecionada)
        .eq("data", dataStr);

      if (errorReservas) throw errorReservas;

      // Buscar bloqueios
      const { data: bloqueios, error: errorBloqueios } = await supabase
        .from("bloqueios_horarios")
        .select("horario")
        .eq("quadra_id", quadraSelecionada)
        .eq("data", dataStr);

      if (errorBloqueios) throw errorBloqueios;

      const horariosBloqueados = new Set(
        bloqueios?.map((b) => b.horario.substring(0, 5)) || []
      );

      // Criar grade de 06:00 às 23:00
      const gradeHorarios: HorarioGrade[] = [];
      for (let h = 6; h <= 23; h++) {
        const hora = `${String(h).padStart(2, "0")}:00`;
        
        if (horariosBloqueados.has(hora)) {
          gradeHorarios.push({
            hora,
            reserva: null,
            status: "bloqueado",
          });
          continue;
        }

        const reserva = reservas?.find((r) => r.horario.substring(0, 5) === hora);
        
        if (reserva) {
          const reservaFormatada: Reserva = {
            ...reserva,
            jogador_nome: (reserva.profiles as any)?.name || "Jogador",
            jogador_telefone: (reserva.profiles as any)?.telefone || "",
          };

          gradeHorarios.push({
            hora,
            reserva: reservaFormatada,
            status: reserva.status as any,
          });
        } else {
          gradeHorarios.push({
            hora,
            reserva: null,
            status: "livre",
          });
        }
      }

      setGrade(gradeHorarios);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar as reservas");
    }
  }

  function abrirDetalhes(horario: HorarioGrade) {
    if (horario.reserva) {
      setReservaSelecionada(horario.reserva);
      setModalVisible(true);
    }
  }

  async function confirmarReserva() {
    if (!reservaSelecionada) return;

    try {
      const { error } = await supabase
        .from("reservas")
        .update({ status: "confirmada" })
        .eq("id", reservaSelecionada.id);

      if (error) throw error;

      Alert.alert("Sucesso", "Reserva confirmada!");
      setModalVisible(false);
      carregarGrade();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível confirmar a reserva");
    }
  }

  async function cancelarReserva() {
    if (!reservaSelecionada) return;

    Alert.alert(
      "Cancelar Reserva",
      "Tem certeza que deseja cancelar esta reserva?",
      [
        { text: "Não", style: "cancel" },
        {
          text: "Sim, Cancelar",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("reservas")
                .update({ status: "cancelada" })
                .eq("id", reservaSelecionada.id);

              if (error) throw error;

              Alert.alert("Sucesso", "Reserva cancelada");
              setModalVisible(false);
              carregarGrade();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível cancelar a reserva");
            }
          },
        },
      ]
    );
  }

  function mudarData(dias: number) {
    const novaData = new Date(dataSelecionada);
    novaData.setDate(novaData.getDate() + dias);
    setDataSelecionada(novaData);
  }

  function getCorStatus(status: string): string {
    switch (status) {
      case "livre":
        return "#10B981"; // Verde
      case "pendente":
        return "#F59E0B"; // Amarelo
      case "confirmada":
        return "#3B82F6"; // Azul
      case "cancelada":
        return "#EF4444"; // Vermelho
      case "bloqueado":
        return "#9CA3AF"; // Cinza
      default:
        return "#10B981";
    }
  }

  function formatarData(data: Date): string {
    return data.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Gerenciar Reservas" showBack />
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (quadras.length === 0) {
    return (
      <View style={styles.container}>
        <AppHeader title="Gerenciar Reservas" showBack />
        <View style={styles.empty}>
          <Ionicons name="tennisball-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyText}>Nenhuma quadra cadastrada</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Gerenciar Reservas" showBack />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Seletor de Quadras */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quadra</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quadrasScroll}
          >
            {quadras.map((quadra) => (
              <TouchableOpacity
                key={quadra.id}
                style={[
                  styles.quadraChip,
                  quadraSelecionada === quadra.id && styles.quadraChipActive,
                ]}
                onPress={() => setQuadraSelecionada(quadra.id)}
              >
                <Text
                  style={[
                    styles.quadraChipText,
                    quadraSelecionada === quadra.id && styles.quadraChipTextActive,
                  ]}
                >
                  {quadra.nome}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Seletor de Data */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data</Text>
          <View style={styles.dateSelector}>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => mudarData(-1)}
            >
              <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
            </TouchableOpacity>
            <View style={styles.dateDisplay}>
              <Text style={styles.dateText}>{formatarData(dataSelecionada)}</Text>
            </View>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => mudarData(1)}
            >
              <Ionicons name="chevron-forward" size={24} color="#6D4AFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Legenda */}
        <View style={styles.legenda}>
          <View style={styles.legendaItem}>
            <View style={[styles.legendaBox, { backgroundColor: "#10B981" }]} />
            <Text style={styles.legendaText}>Livre</Text>
          </View>
          <View style={styles.legendaItem}>
            <View style={[styles.legendaBox, { backgroundColor: "#F59E0B" }]} />
            <Text style={styles.legendaText}>Pendente</Text>
          </View>
          <View style={styles.legendaItem}>
            <View style={[styles.legendaBox, { backgroundColor: "#3B82F6" }]} />
            <Text style={styles.legendaText}>Confirmada</Text>
          </View>
          <View style={styles.legendaItem}>
            <View style={[styles.legendaBox, { backgroundColor: "#9CA3AF" }]} />
            <Text style={styles.legendaText}>Bloqueado</Text>
          </View>
        </View>

        {/* Grade de Horários */}
        <View style={styles.gradeContainer}>
          <View style={styles.horariosGrid}>
            {grade.map((horario) => (
              <TouchableOpacity
                key={horario.hora}
                style={[
                  styles.horarioCard,
                  { backgroundColor: getCorStatus(horario.status) },
                ]}
                onPress={() => abrirDetalhes(horario)}
                disabled={horario.status === "livre" || horario.status === "bloqueado"}
              >
                <Text style={styles.horarioText}>{horario.hora}</Text>
                {horario.status === "pendente" && (
                  <View style={styles.badgePendente}>
                    <Ionicons name="alert-circle" size={16} color="#FFF" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Modal de Detalhes */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Ionicons name="calendar" size={24} color="#6D4AFF" />
              <Text style={styles.modalTitle}>
                Reserva - {reservaSelecionada?.horario.substring(0, 5)}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.infoRow}>
                <Ionicons name="person" size={20} color="#6B7280" />
                <Text style={styles.infoLabel}>Jogador:</Text>
                <Text style={styles.infoValue}>
                  {reservaSelecionada?.jogador_nome}
                </Text>
              </View>

              {reservaSelecionada?.jogador_telefone && (
                <View style={styles.infoRow}>
                  <Ionicons name="call" size={20} color="#6B7280" />
                  <Text style={styles.infoLabel}>Telefone:</Text>
                  <Text style={styles.infoValue}>
                    {reservaSelecionada.jogador_telefone}
                  </Text>
                </View>
              )}

              <View style={styles.infoRow}>
                <Ionicons name="cash" size={20} color="#6B7280" />
                <Text style={styles.infoLabel}>Valor:</Text>
                <Text style={styles.infoValue}>
                  R$ {reservaSelecionada?.valor.toFixed(2)}
                </Text>
              </View>

              <View style={styles.infoRow}>
                <Ionicons name="information-circle" size={20} color="#6B7280" />
                <Text style={styles.infoLabel}>Status:</Text>
                <Text
                  style={[
                    styles.infoValue,
                    { color: getCorStatus(reservaSelecionada?.status || "") },
                  ]}
                >
                  {reservaSelecionada?.status === "pendente"
                    ? "Aguardando Confirmação"
                    : reservaSelecionada?.status === "confirmada"
                    ? "Confirmada"
                    : "Cancelada"}
                </Text>
              </View>
            </View>

            {reservaSelecionada?.status === "pendente" && (
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.confirmarButton]}
                  onPress={confirmarReserva}
                >
                  <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                  <Text style={styles.actionButtonText}>Confirmar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.cancelarButton]}
                  onPress={cancelarReserva}
                >
                  <Ionicons name="close-circle" size={20} color="#FFF" />
                  <Text style={styles.actionButtonText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            )}

            {reservaSelecionada?.status === "confirmada" && (
              <TouchableOpacity
                style={[styles.actionButton, styles.cancelarButton, { width: "100%" }]}
                onPress={cancelarReserva}
              >
                <Ionicons name="close-circle" size={20} color="#FFF" />
                <Text style={styles.actionButtonText}>Cancelar Reserva</Text>
              </TouchableOpacity>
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
    backgroundColor: "#F8F9FC",
  },
  content: {
    flex: 1,
  },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
  },
  section: {
    marginTop: 20,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  quadrasScroll: {
    gap: 10,
  },
  quadraChip: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  quadraChipActive: {
    backgroundColor: "#EDE9FE",
    borderColor: "#6D4AFF",
  },
  quadraChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  quadraChipTextActive: {
    color: "#6D4AFF",
  },
  dateSelector: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dateButton: {
    padding: 8,
  },
  dateDisplay: {
    flex: 1,
    alignItems: "center",
  },
  dateText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    textTransform: "capitalize",
  },
  legenda: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 20,
    paddingHorizontal: 20,
  },
  legendaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendaBox: {
    width: 16,
    height: 16,
    borderRadius: 4,
  },
  legendaText: {
    fontSize: 12,
    color: "#6B7280",
  },
  gradeContainer: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  horariosGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  horarioCard: {
    width: "22%",
    aspectRatio: 1,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  horarioText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
    textAlign: "center",
    position: "absolute",
    width: "100%",
  },
  badgePendente: {
    position: "absolute",
    top: 4,
    right: 4,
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
    padding: 24,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 24,
  },
  modalTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalBody: {
    gap: 16,
    marginBottom: 24,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  infoLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "600",
  },
  infoValue: {
    flex: 1,
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "600",
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  confirmarButton: {
    backgroundColor: "#10B981",
  },
  cancelarButton: {
    backgroundColor: "#EF4444",
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
