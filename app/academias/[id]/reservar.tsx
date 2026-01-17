// app/academias/[id]/reservar.tsx - VERSÃO COM BOTÃO FIXO E MODAL
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";
import BottomTabBar from "@/components/BottomTabBar";

interface Quadra {
  id: string;
  nome: string;
  tipo: string;
  preco_hora: number;
  adicional_noturno: number;
  coberta: boolean;
  iluminacao: boolean;
  horarios_funcionamento?: {
    [key: string]: { inicio: string; fim: string };
  };
}

interface HorarioDisponivel {
  hora: string;
  disponivel: boolean;
  motivo?: string; // "reservado", "bloqueado", "fora_funcionamento"
  periodo: "manha" | "tarde" | "noite";
}

const HORARIOS = [
  { hora: "06:00", periodo: "manha" },
  { hora: "07:00", periodo: "manha" },
  { hora: "08:00", periodo: "manha" },
  { hora: "09:00", periodo: "manha" },
  { hora: "10:00", periodo: "manha" },
  { hora: "11:00", periodo: "manha" },
  { hora: "12:00", periodo: "tarde" },
  { hora: "13:00", periodo: "tarde" },
  { hora: "14:00", periodo: "tarde" },
  { hora: "15:00", periodo: "tarde" },
  { hora: "16:00", periodo: "tarde" },
  { hora: "17:00", periodo: "tarde" },
  { hora: "18:00", periodo: "noite" },
  { hora: "19:00", periodo: "noite" },
  { hora: "20:00", periodo: "noite" },
  { hora: "21:00", periodo: "noite" },
  { hora: "22:00", periodo: "noite" },
] as const;

const DIAS_SEMANA = [
  "domingo",
  "segunda",
  "terca",
  "quarta",
  "quinta",
  "sexta",
  "sabado",
];

export default function ReservarQuadraScreen() {
  const { id: academiaId } = useLocalSearchParams();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [quadras, setQuadras] = useState<Quadra[]>([]);
  const [quadraSelecionada, setQuadraSelecionada] = useState<string | null>(null);
  const [dataSelecionada, setDataSelecionada] = useState(new Date());
  const [horarioSelecionado, setHorarioSelecionado] = useState<string | null>(null);
  const [horariosDisponiveis, setHorariosDisponiveis] = useState<HorarioDisponivel[]>([]);
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    carregarQuadras();
  }, []);

  useEffect(() => {
    if (quadraSelecionada) {
      carregarHorariosDisponiveis();
    }
  }, [quadraSelecionada, dataSelecionada]);

  async function carregarQuadras() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("quadras")
        .select("*")
        .eq("empresa_id", academiaId)
        .eq("ativa", true)
        .order("nome");

      if (error) throw error;

      setQuadras(data || []);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar as quadras");
    } finally {
      setLoading(false);
    }
  }

  async function carregarHorariosDisponiveis() {
    if (!quadraSelecionada) return;

    try {
      const quadra = quadras.find((q) => q.id === quadraSelecionada);
      if (!quadra) return;

      const dataStr = dataSelecionada.toISOString().split("T")[0];
      const diaSemana = DIAS_SEMANA[dataSelecionada.getDay()];

      // Buscar reservas existentes
      const { data: reservas, error: reservasError } = await supabase
        .from("reservas")
        .select("horario")
        .eq("quadra_id", quadraSelecionada)
        .eq("data", dataStr)
        .in("status", ["pendente", "confirmada"]);

      if (reservasError) throw reservasError;

      // Buscar bloqueios
      const { data: bloqueios, error: bloqueiosError } = await supabase
        .from("bloqueios_horarios")
        .select("horario")
        .eq("quadra_id", quadraSelecionada)
        .eq("data", dataStr);

      if (bloqueiosError) throw bloqueiosError;

      const horariosReservados = new Set(
        reservas?.map((r) => r.horario.substring(0, 5)) || []
      );
      const horariosBloqueados = new Set(
        bloqueios?.map((b) => b.horario.substring(0, 5)) || []
      );

      // Verificar horário de funcionamento
      const funcionamento = quadra.horarios_funcionamento?.[diaSemana];

      const horarios: HorarioDisponivel[] = HORARIOS.map((h) => {
        if (horariosReservados.has(h.hora)) {
          return { ...h, disponivel: false, motivo: "reservado" };
        }
        if (horariosBloqueados.has(h.hora)) {
          return { ...h, disponivel: false, motivo: "bloqueado" };
        }
        if (funcionamento) {
          const horaNum = parseInt(h.hora.split(":")[0]);
          const inicioNum = parseInt(funcionamento.inicio.split(":")[0]);
          const fimNum = parseInt(funcionamento.fim.split(":")[0]);

          if (horaNum < inicioNum || horaNum >= fimNum) {
            return { ...h, disponivel: false, motivo: "fora_funcionamento" };
          }
        }
        return { ...h, disponivel: true };
      });

      setHorariosDisponiveis(horarios);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os horários disponíveis");
    }
  }

  async function confirmarReserva() {
    if (!quadraSelecionada || !horarioSelecionado) {
      Alert.alert("Atenção", "Selecione uma quadra e um horário");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado para reservar");
        return;
      }

      const quadra = quadras.find((q) => q.id === quadraSelecionada);
      if (!quadra) return;

      const isNoturno = parseInt(horarioSelecionado.split(":")[0]) >= 18;
      const valor = quadra.preco_hora + (isNoturno ? quadra.adicional_noturno : 0);

      const { error } = await supabase.from("reservas").insert({
        quadra_id: quadraSelecionada,
        user_id: user.id,
        empresa_id: academiaId,
        data: dataSelecionada.toISOString().split("T")[0],
        horario: horarioSelecionado,
        valor,
        status: "pendente",
      });

      if (error) throw error;

      setModalVisible(false);

      Alert.alert(
        "Sucesso! 🎾",
        "Reserva solicitada! Aguarde a confirmação da academia.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error: any) {
      
      setModalVisible(false);

      // Mensagem de erro mais específica
      if (error.code === '23505') {
        Alert.alert("Atenção", "Este horário já foi reservado. Por favor, escolha outro.");
        carregarHorariosDisponiveis(); // Recarregar horários
      } else {
        Alert.alert("Erro", "Não foi possível criar a reserva. Tente novamente.");
      }
    }
  }

  function proximoDia() {
    const nova = new Date(dataSelecionada);
    nova.setDate(nova.getDate() + 1);
    setDataSelecionada(nova);
    setHorarioSelecionado(null);
  }

  function diaAnterior() {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    
    const nova = new Date(dataSelecionada);
    nova.setDate(nova.getDate() - 1);
    
    if (nova >= hoje) {
      setDataSelecionada(nova);
      setHorarioSelecionado(null);
    }
  }

  function formatarData(data: Date) {
    return data.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
    });
  }

  function getMotivoIndisponibilidade(horario: HorarioDisponivel): string {
    if (horario.disponivel) return "";
    
    switch (horario.motivo) {
      case "reservado":
        return "Já reservado";
      case "bloqueado":
        return "Bloqueado pela academia";
      case "fora_funcionamento":
        return "Fora do horário de funcionamento";
      default:
        return "Indisponível";
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Reservar Quadra" showBack showNotifications={false} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (quadras.length === 0) {
    return (
      <View style={styles.container}>
        <AppHeader title="Reservar Quadra" showBack showNotifications={false} />
        <View style={styles.emptyContainer}>
          <Ionicons name="tennisball-outline" size={64} color="#9CA3AF" />
          <Text style={styles.emptyText}>Nenhuma quadra disponível</Text>
        </View>
        <BottomTabBar />
      </View>
    );
  }

  const quadraAtual = quadras.find((q) => q.id === quadraSelecionada);
  const mostrarBotaoFixo = quadraSelecionada && horarioSelecionado && quadraAtual;

  return (
    <View style={styles.container}>
      <AppHeader title="Reservar Quadra" showBack showNotifications={false} />
      
      <ScrollView style={styles.scrollView}>
        {/* Seleção de Quadra */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Escolha a Quadra</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {quadras.map((quadra) => (
              <TouchableOpacity
                key={quadra.id}
                style={[
                  styles.quadraCard,
                  quadraSelecionada === quadra.id && styles.quadraCardSelected,
                ]}
                onPress={() => {
                  setQuadraSelecionada(quadra.id);
                  setHorarioSelecionado(null);
                }}
              >
                <Text style={styles.quadraNome}>{quadra.nome}</Text>
                <Text style={styles.quadraTipo}>{quadra.tipo}</Text>
                <Text style={styles.quadraPreco}>
                  R$ {quadra.preco_hora.toFixed(2)}/h
                </Text>
                {quadra.coberta && (
                  <View style={styles.quadraBadge}>
                    <Ionicons name="umbrella" size={12} color="#6D4AFF" />
                    <Text style={styles.quadraBadgeText}>Coberta</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Seleção de Data */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Escolha a Data</Text>
          <View style={styles.dateSelector}>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={diaAnterior}
            >
              <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
            </TouchableOpacity>
            
            <View style={styles.dateDisplay}>
              <Text style={styles.dateText}>
                {formatarData(dataSelecionada)}
              </Text>
            </View>
            
            <TouchableOpacity
              style={styles.dateButton}
              onPress={proximoDia}
            >
              <Ionicons name="chevron-forward" size={24} color="#6D4AFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Seleção de Horário */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Escolha o Horário</Text>
          
          {/* Legenda */}
          <View style={styles.legenda}>
            <View style={styles.legendaItem}>
              <View style={[styles.legendaBox, { backgroundColor: "#10B981" }]} />
              <Text style={styles.legendaText}>Disponível</Text>
            </View>
            <View style={styles.legendaItem}>
              <View style={[styles.legendaBox, { backgroundColor: "#EF4444" }]} />
              <Text style={styles.legendaText}>Reservado</Text>
            </View>
            <View style={styles.legendaItem}>
              <View style={[styles.legendaBox, { backgroundColor: "#F59E0B" }]} />
              <Text style={styles.legendaText}>Bloqueado</Text>
            </View>
            <View style={styles.legendaItem}>
              <View style={[styles.legendaBox, { backgroundColor: "#9CA3AF" }]} />
              <Text style={styles.legendaText}>Fechado</Text>
            </View>
          </View>

          {/* Grid de Horários */}
          <View style={styles.horariosGrid}>
            {horariosDisponiveis.map((horario) => {
              const isSelected = horarioSelecionado === horario.hora;
              const corFundo = horario.disponivel
                ? (isSelected ? "#6D4AFF" : "#10B981")
                : (horario.motivo === "reservado" ? "#EF4444" : 
                   horario.motivo === "bloqueado" ? "#F59E0B" : "#9CA3AF");

              return (
                <TouchableOpacity
                  key={horario.hora}
                  style={[
                    styles.horarioCard,
                    { 
                      backgroundColor: corFundo,
                      opacity: horario.disponivel ? 1 : 0.6,
                    },
                  ]}
                  onPress={() => {
                    if (horario.disponivel) {
                      setHorarioSelecionado(horario.hora);
                    } else {
                      Alert.alert(
                        "Horário Indisponível",
                        getMotivoIndisponibilidade(horario)
                      );
                    }
                  }}
                  disabled={!horario.disponivel}
                >
                  <Text style={styles.horarioText}>{horario.hora}</Text>
                  {isSelected && (
                    <Ionicons name="checkmark-circle" size={20} color="#FFF" style={styles.checkIcon} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Espaço para o botão fixo */}
        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Botão Fixo Flutuante */}
      {mostrarBotaoFixo && (
        <View style={styles.botaoFixoContainer}>
          <TouchableOpacity
            style={styles.botaoFixo}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="checkmark-circle" size={24} color="#FFF" />
            <Text style={styles.botaoFixoText}>Confirmar Reserva</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Modal de Confirmação */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Ionicons name="calendar" size={32} color="#6D4AFF" />
              <Text style={styles.modalTitle}>Confirmar Reserva</Text>
            </View>

            <View style={styles.modalContent}>
              <View style={styles.modalRow}>
                <Ionicons name="tennisball" size={20} color="#6D4AFF" />
                <View style={styles.modalRowContent}>
                  <Text style={styles.modalLabel}>Quadra</Text>
                  <Text style={styles.modalValue}>{quadraAtual?.nome}</Text>
                </View>
              </View>

              <View style={styles.modalRow}>
                <Ionicons name="calendar-outline" size={20} color="#6D4AFF" />
                <View style={styles.modalRowContent}>
                  <Text style={styles.modalLabel}>Data</Text>
                  <Text style={styles.modalValue}>
                    {dataSelecionada.toLocaleDateString("pt-BR", {
                      weekday: "long",
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </Text>
                </View>
              </View>

              <View style={styles.modalRow}>
                <Ionicons name="time-outline" size={20} color="#6D4AFF" />
                <View style={styles.modalRowContent}>
                  <Text style={styles.modalLabel}>Horário</Text>
                  <Text style={styles.modalValue}>{horarioSelecionado}</Text>
                </View>
              </View>

              <View style={styles.modalDivider} />

              <View style={styles.modalRow}>
                <Ionicons name="cash" size={24} color="#10B981" />
                <View style={styles.modalRowContent}>
                  <Text style={styles.modalLabel}>Valor Total</Text>
                  <Text style={styles.modalPreco}>
                    R$ {quadraAtual ? (
                      quadraAtual.preco_hora +
                      (horarioSelecionado && parseInt(horarioSelecionado.split(":")[0]) >= 18
                        ? quadraAtual.adicional_noturno
                        : 0)
                    ).toFixed(2) : "0.00"}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButtonCancel}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalButtonCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalButtonConfirm}
                onPress={confirmarReserva}
              >
                <Text style={styles.modalButtonConfirmText}>Confirmar</Text>
                <Ionicons name="checkmark" size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <BottomTabBar />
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
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  emptyText: {
    fontSize: 16,
    color: "#6B7280",
  },
  scrollView: {
    flex: 1,
  },
  section: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  quadraCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginRight: 12,
    minWidth: 160,
    borderWidth: 2,
    borderColor: "transparent",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  quadraCardSelected: {
    borderColor: "#6D4AFF",
    backgroundColor: "#F5F3FF",
  },
  quadraNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  quadraTipo: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 8,
  },
  quadraPreco: {
    fontSize: 18,
    fontWeight: "700",
    color: "#6D4AFF",
    marginBottom: 8,
  },
  quadraBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  quadraBadgeText: {
    fontSize: 12,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  dateSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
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
    marginBottom: 16,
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
  checkIcon: {
    position: "absolute",
    top: 4,
    right: 4,
  },
  // Botão Fixo Flutuante
  botaoFixoContainer: {
    position: "absolute",
    bottom: 80, // Acima do menu inferior
    left: 20,
    right: 20,
    zIndex: 1000,
  },
  botaoFixo: {
    backgroundColor: "#6D4AFF",
    borderRadius: 16,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  botaoFixoText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: "#FFF",
    borderRadius: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeader: {
    alignItems: "center",
    paddingTop: 32,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 12,
  },
  modalContent: {
    padding: 24,
  },
  modalRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 20,
  },
  modalRowContent: {
    flex: 1,
  },
  modalLabel: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "600",
    marginBottom: 4,
  },
  modalValue: {
    fontSize: 16,
    color: "#1F2937",
    fontWeight: "600",
    textTransform: "capitalize",
  },
  modalDivider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 8,
  },
  modalPreco: {
    fontSize: 24,
    color: "#10B981",
    fontWeight: "700",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    padding: 24,
    paddingTop: 0,
  },
  modalButtonCancel: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  modalButtonCancelText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6B7280",
  },
  modalButtonConfirm: {
    flex: 1,
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  modalButtonConfirmText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
