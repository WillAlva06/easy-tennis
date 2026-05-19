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
  Linking,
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
  const [reservasPendentes, setReservasPendentes] = useState<Reserva[]>([]);
  
  const [modalVisible, setModalVisible] = useState(false);
  const [reservaSelecionada, setReservaSelecionada] = useState<Reserva | null>(null);

  useEffect(() => {
    carregarQuadras();
  }, []);

  useEffect(() => {
    if (quadraSelecionada) {
      carregarGrade();
      carregarReservasPendentes();
    }
  }, [quadraSelecionada, dataSelecionada]);

  async function carregarQuadras() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("quadras")
        .select("id, nome")
        .eq("academia_id", user.id)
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

  async function carregarReservasPendentes() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // ✅ NOVO: Buscar TODAS as reservas pendentes da quadra (não apenas do dia)
      const { data: reservas, error } = await supabase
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
        .eq("status", "pendente")
        .order("horario", { ascending: true });

      if (error) throw error;

      // ✅ NOVO: Formatar dados das reservas pendentes
      const reservasFormatadas = reservas?.map((r) => ({
        ...r,
        jogador_nome: (r.profiles as any)?.name || "Jogador",
        jogador_telefone: (r.profiles as any)?.telefone || "",
      })) || [];

      setReservasPendentes(reservasFormatadas);
    } catch (error) {
      console.error("Erro ao carregar reservas pendentes:", error);
    }
  }

  async function carregarGrade() {
    try {
      const ano = dataSelecionada.getFullYear();
      const mes = String(dataSelecionada.getMonth() + 1).padStart(2, "0");
      const dia = String(dataSelecionada.getDate()).padStart(2, "0");
      const dataStr = `${ano}-${mes}-${dia}`;

      const { data: quadraData, error: errorQuadra } = await supabase
        .from("quadras")
        .select("*")
        .eq("id", quadraSelecionada)
        .single();

      if (errorQuadra) throw errorQuadra;

      // ✅ CORRIGIDO: Buscar usando UTC timestamps
      const inicioData = `${dataStr}T00:00:00+00:00`;
      const fimData = `${dataStr}T23:59:59+00:00`;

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
        .gte("horario", inicioData)
        .lt("horario", fimData)
        .in("status", ["pendente", "confirmada"]);

      if (errorReservas) throw errorReservas;

      const { data: bloqueios, error: errorBloqueios } = await supabase
        .from("bloqueios_horarios")
        .select("horario")
        .eq("quadra_id", quadraSelecionada)
        .eq("data", dataStr);

      if (errorBloqueios) throw errorBloqueios;

      const horariosBloqueados = new Set(
        bloqueios?.map((b) => {
          const timestamp = new Date(b.horario);
          const horas = String(timestamp.getHours()).padStart(2, "0");
          const minutos = String(timestamp.getMinutes()).padStart(2, "0");
          return `${horas}:${minutos}`;
        }) || []
      );

      const diasSemana = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
      const diaSemana = diasSemana[dataSelecionada.getDay()];
      const horariosDisponiveis = new Set<string>();

      if (quadraData?.horarios_funcionamento) {
        let horariosObj = quadraData.horarios_funcionamento;
        if (typeof horariosObj === "string") {
          try {
            horariosObj = JSON.parse(horariosObj);
          } catch (e) {
            console.log("⚠️ Erro ao fazer parse de horarios_funcionamento");
            horariosObj = {};
          }
        }

        const intervalo = horariosObj[diaSemana];
        if (intervalo && intervalo.inicio && intervalo.fim) {
          const [horaInicio] = intervalo.inicio.split(":").map(Number);
          const [horaFim] = intervalo.fim.split(":").map(Number);
          
          for (let h = horaInicio; h <= horaFim; h++) {
            horariosDisponiveis.add(`${String(h).padStart(2, "0")}:00`);
          }
        }
      }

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

        if (horariosDisponiveis.size > 0 && !horariosDisponiveis.has(hora)) {
          gradeHorarios.push({
            hora,
            reserva: null,
            status: "bloqueado",
          });
          continue;
        }

        const reserva = reservas?.find((r) => {
          const timestamp = new Date(r.horario);
          const horas = String(timestamp.getHours()).padStart(2, "0");
          const minutos = String(timestamp.getMinutes()).padStart(2, "0");
          const horaFormatada = `${horas}:${minutos}`;
          return horaFormatada === hora;
        });
        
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
      // ✅ CORRIGIDO: Extrair data sem hora para filtrar corretamente
      let dataFormatada = reservaSelecionada.data;
      if (reservaSelecionada.data.includes('T')) {
        const timestamp = new Date(reservaSelecionada.data);
        const ano = timestamp.getFullYear();
        const mes = String(timestamp.getMonth() + 1).padStart(2, '0');
        const dia = String(timestamp.getDate()).padStart(2, '0');
        dataFormatada = `${ano}-${mes}-${dia}`;
      }

      // ✅ CORRIGIDO: Confirmar TODAS as reservas do mesmo bloco (mesma data, usuário, quadra)
      const { error } = await supabase
        .from("reservas")
        .update({ status: "confirmada" })
        .gte("horario", `${dataFormatada}T00:00:00+00:00`)
        .lt("horario", `${dataFormatada}T23:59:59+00:00`)
        .eq("user_id", reservaSelecionada.user_id)
        .eq("quadra_id", reservaSelecionada.quadra_id)
        .eq("status", "pendente");

      if (error) throw error;

      // ✅ REMOVIDO: Notificação agora é enviada pelo trigger notificar_jogador_status_reserva
      // Isso evita duplicação de notificações

      Alert.alert("Sucesso", "Reserva confirmada!");
      setModalVisible(false);
      carregarGrade();
      carregarReservasPendentes();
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
              // ✅ BUG #3 CORRIGIDO: Cancelar APENAS esta reserva (por ID)
              const { error } = await supabase
                .from("reservas")
                .update({ status: "cancelada" })
                .eq("id", reservaSelecionada.id);

              if (error) throw error;

              // ✅ REMOVIDO: Notificação agora é enviada pelo trigger notificar_jogador_status_reserva
              // Isso evita duplicação de notificações

              Alert.alert("Sucesso", "Reserva cancelada");
              setModalVisible(false);
              carregarGrade();
              carregarReservasPendentes();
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
        return "#10B981";
      case "pendente":
        return "#6D4AFF";
      case "confirmada":
        return "#F59E0B";
      case "cancelada":
        return "#10B981";
      case "bloqueado":
        return "#9CA3AF";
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

  function extrairHora(horario: string): string {
    const timestamp = new Date(horario);
    const horas = String(timestamp.getHours()).padStart(2, "0");
    const minutos = String(timestamp.getMinutes()).padStart(2, "0");
    return `${horas}:${minutos}`;
  }

  function abrirWhatsApp(telefone: string, nome: string) {
    if (!telefone) {
      Alert.alert("Aviso", "Telefone não disponível");
      return;
    }
    const telefoneLimpo = telefone.replace(/\D/g, "");
    const telefoneFormatado = telefoneLimpo.startsWith("55") ? telefoneLimpo : `55${telefoneLimpo}`;
    const mensagem = `Olá ${nome}, tudo bem? Gostaria de confirmar sua reserva.`;
    const url = `https://wa.me/${telefoneFormatado}?text=${encodeURIComponent(mensagem)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert("Erro", "Não foi possível abrir o WhatsApp");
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

        {/* ✅ NOVO: Seção de Reservas Pendentes */}
        {reservasPendentes.length > 0 && (
          <View style={styles.section}>
            <View style={styles.pendentesHeader}>
              <Text style={styles.sectionTitle}>
                Aguardando Confirmação ({reservasPendentes.length})
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pendentesScroll}
            >
              {reservasPendentes.map((reserva) => (
                <View key={reserva.id} style={styles.cardPendente}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardQuadra}>
                      {quadras.find(q => q.id === reserva.quadra_id)?.nome}
                    </Text>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusBadgeText}>Pendente</Text>
                    </View>
                  </View>

                  <View style={styles.cardInfo}>
                    <View style={styles.infoItem}>
                      <Ionicons name="person" size={16} color="#6B7280" />
                      <Text style={styles.infoLabel}>Jogador:</Text>
                      <Text style={styles.infoValue}>{reserva.jogador_nome}</Text>
                    </View>

                    {reserva.jogador_telefone && (
                      <View style={styles.infoItem}>
                        <Ionicons name="call" size={16} color="#6B7280" />
                        <Text style={styles.infoLabel}>Telefone:</Text>
                        <Text style={styles.infoValue}>{reserva.jogador_telefone}</Text>
                      </View>
                    )}

                    <View style={styles.infoItem}>
                      <Ionicons name="calendar" size={16} color="#6B7280" />
                      <Text style={styles.infoLabel}>Data:</Text>
                      <Text style={styles.infoValue}>
                        {(() => {
                          const [ano, mes, dia] = reserva.data.split('-');
                          return `${dia}/${mes}/${ano}`;
                        })()}
                      </Text>
                    </View>

                    <View style={styles.infoItem}>
                      <Ionicons name="time" size={16} color="#6B7280" />
                      <Text style={styles.infoLabel}>Horário:</Text>
                      <Text style={styles.infoValue}>{extrairHora(reserva.horario)}</Text>
                    </View>

                    <View style={styles.infoItem}>
                      <Ionicons name="cash" size={16} color="#6B7280" />
                      <Text style={styles.infoLabel}>Valor:</Text>
                      <Text style={styles.infoValue}>R$ {reserva.valor.toFixed(2)}</Text>
                    </View>
                  </View>

                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={[styles.cardButton, styles.whatsappBtn]}
                      onPress={() => abrirWhatsApp(reserva.jogador_telefone, reserva.jogador_nome)}
                    >
                      <Ionicons name="logo-whatsapp" size={18} color="#FFF" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.cardButton, styles.cancelarBtn]}
                      onPress={() => {
                        setReservaSelecionada(reserva);
                        cancelarReserva();
                      }}
                    >
                      <Ionicons name="close" size={18} color="#FFF" />
                      <Text style={styles.cardButtonText}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.cardButton, styles.confirmarBtn]}
                      onPress={() => {
                        setReservaSelecionada(reserva);
                        confirmarReserva();
                      }}
                    >
                      <Ionicons name="checkmark" size={18} color="#FFF" />
                      <Text style={styles.cardButtonText}>Confirmar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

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
            <Text style={styles.legendaText}>Disponível</Text>
          </View>
          <View style={styles.legendaItem}>
            <View style={[styles.legendaBox, { backgroundColor: "#F59E0B" }]} />
            <Text style={styles.legendaText}>Confirmada</Text>
          </View>
          <View style={styles.legendaItem}>
            <View style={[styles.legendaBox, { backgroundColor: "#6D4AFF" }]} />
            <Text style={styles.legendaText}>Pendente</Text>
          </View>
          <View style={styles.legendaItem}>
            <View style={[styles.legendaBox, { backgroundColor: "#9CA3AF" }]} />
            <Text style={styles.legendaText}>Indisponível</Text>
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
                Reserva - {extrairHora(reservaSelecionada?.horario || "")}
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
                  style={[styles.actionButton, styles.whatsappButton]}
                  onPress={() => abrirWhatsApp(reservaSelecionada?.jogador_telefone || "", reservaSelecionada?.jogador_nome || "")}
                >
                  <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.cancelarButton]}
                  onPress={cancelarReserva}
                >
                  <Ionicons name="close-circle" size={20} color="#FFF" />
                  <Text style={styles.actionButtonText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.confirmarButton]}
                  onPress={confirmarReserva}
                >
                  <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                  <Text style={styles.actionButtonText}>Confirmar</Text>
                </TouchableOpacity>
              </View>
            )}

            {reservaSelecionada?.status === "confirmada" && (
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.whatsappButton]}
                  onPress={() => abrirWhatsApp(reservaSelecionada?.jogador_telefone || "", reservaSelecionada?.jogador_nome || "")}
                >
                  <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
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
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9fcf8",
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
  // ✅ NOVO: Estilos para seção de pendências
  pendentesHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  pendentesScroll: {
    gap: 12,
  },
  cardPendente: {
    width: 280,
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: "#FEE2E2",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardQuadra: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    flex: 1,
  },
  statusBadge: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#F59E0B",
  },
  cardInfo: {
    gap: 8,
    marginBottom: 12,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "600",
    minWidth: 70,
  },
  infoValue: {
    flex: 1,
    fontSize: 12,
    color: "#1F2937",
    fontWeight: "600",
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
  },
  cardButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 10,
    borderRadius: 10,
  },
  confirmarBtn: {
    backgroundColor: "#10B981",
  },
  cancelarBtn: {
    backgroundColor: "#EF4444",
  },
  whatsappBtn: {
    backgroundColor: "#25D366",
    flex: 0.5,
  },
  cardButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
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
    marginBottom: 30,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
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
    gap: 6,
    marginBottom: 20,
    paddingVertical: 18,
    borderRadius: 24,
  },
  confirmarButton: {
    backgroundColor: "#10B981",
  },
  cancelarButton: {
    backgroundColor: "#EF4444",
  },
  whatsappButton: {
    backgroundColor: "#25D366",
    flex: 0.5,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },
});
