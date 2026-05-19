// app/academias/[id]/reservar.tsx - VERSÃO COM MÚLTIPLOS HORÁRIOS
// ✅ CORRIGIDO: Formatação de data sem conversão UTC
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
import { sendEventConfirmationEmail } from "../../../services/emailService";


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
  motivo?: string;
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
  { hora: "23:00", periodo: "noite" },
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

// ✅ NOVO: Função para formatar data sem conversão UTC
function formatarDataParaBanco(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

export default function ReservarQuadraScreen() {
  const { id: academiaId } = useLocalSearchParams();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [quadras, setQuadras] = useState<Quadra[]>([]);
  const [quadraSelecionada, setQuadraSelecionada] = useState<string | null>(null);
  const [dataSelecionada, setDataSelecionada] = useState(new Date());
  const [horariosSelecionados, setHorariosSelecionados] = useState<string[]>([]);
  const [horariosDisponiveis, setHorariosDisponiveis] = useState<HorarioDisponivel[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [academiaUserId, setAcademiaUserId] = useState<string | null>(null);
  const [notificacaoEnviada, setNotificacaoEnviada] = useState(false);

  useEffect(() => {
    carregarQuadras();
    carregarAcademiaUserId();
  }, []);

  useEffect(() => {
    if (quadraSelecionada) {
      carregarHorariosDisponiveis();
    }
  }, [quadraSelecionada, dataSelecionada]);

  async function carregarAcademiaUserId() {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", academiaId)
        .single();

      if (error) {
        console.error("❌ Erro ao buscar academia user_id:", error);
        return;
      }

      if (data?.id) {
        setAcademiaUserId(data.id);
        console.log("✅ Academia user_id carregado:", data.id.substring(0, 8) + "...");
      }
    } catch (error) {
      console.error("❌ Erro ao carregar academia user_id:", error);
    }
  }

  async function carregarQuadras() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("quadras")
        .select("*")
        .eq("academia_id", academiaId)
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

      // ✅ CORRIGIDO: Usar função de formatação sem UTC
      const dataStr = formatarDataParaBanco(dataSelecionada);
      const diaSemana = DIAS_SEMANA[dataSelecionada.getDay()];

      console.log("🔍 Buscando reservas para:", { dataStr, quadraSelecionada });

      // ✅ CORRIGIDO: Buscar usando timestamps em GMT-3
      const inicioData = `${dataStr}T00:00:00-03:00`;  // GMT-3
      const fimData = `${dataStr}T23:59:59-03:00`;     // GMT-3
      
      const { data: reservas, error: reservasError } = await supabase
        .from("reservas")
        .select("horario")
        .eq("quadra_id", quadraSelecionada)
        .gte("horario", inicioData)
        .lt("horario", fimData)
        .in("status", ["pendente", "confirmada"]);

      if (reservasError) throw reservasError;

      console.log("📋 Reservas encontradas:", reservas?.length || 0, reservas);

      const { data: bloqueios, error: bloqueiosError } = await supabase
        .from("bloqueios_horarios")
        .select("horario")
        .eq("quadra_id", quadraSelecionada)
        .eq("data", dataStr);

      if (bloqueiosError) throw bloqueiosError;

      // ✅ CORRIGIDO: Extrair hora com conversão de timezone se necessário
      // Se tem +00:00 (UTC), converter para GMT-3
      // Se tem -03:00 (GMT-3), extrair direto
      const horariosReservados = new Set(
        reservas?.map((r) => {
          const horarioStr = r.horario;
          
          // Se tem +00:00 (UTC), JavaScript já converte para timezone local
          if (horarioStr.includes('+00:00')) {
            const date = new Date(horarioStr);
            const horas = String(date.getHours()).padStart(2, '0');
            const minutos = String(date.getMinutes()).padStart(2, '0');
            return `${horas}:${minutos}`;
          }
          
          // Se tem -03:00 (GMT-3), extrair direto
          const match = horarioStr.match(/T(\d{2}):(\d{2}):/);
          if (match) {
            return `${match[1]}:${match[2]}`;
          }
          return "";
        }).filter(Boolean) || []
      );
      // ✅ CORRIGIDO: Extrair hora com conversão de timezone se necessário
      // Se tem +00:00 (UTC), converter para GMT-3
      // Se tem -03:00 (GMT-3), extrair direto
      const horariosBloqueados = new Set(
        bloqueios?.map((b) => {
          const horarioStr = b.horario;
          
          // Se tem +00:00 (UTC), JavaScript já converte para timezone local
          if (horarioStr.includes('+00:00')) {
            const date = new Date(horarioStr);
            const horas = String(date.getHours()).padStart(2, '0');
            const minutos = String(date.getMinutes()).padStart(2, '0');
            return `${horas}:${minutos}`;
          }
          
          // Se tem -03:00 (GMT-3), extrair direto
          const match = horarioStr.match(/T(\d{2}):(\d{2}):/);
          if (match) {
            return `${match[1]}:${match[2]}`;
          }
          return "";
        }).filter(Boolean) || []
      );

      console.log("🟠 Horários Reservados (Set):", Array.from(horariosReservados));
      console.log("🔴 Horários Bloqueados (Set):", Array.from(horariosBloqueados));

      const funcionamento = quadra.horarios_funcionamento?.[diaSemana];

      // ✅ CORRIGIDO: Comparar datas como strings (YYYY-MM-DD)
      const hoje = new Date();
      const dataHojeStr = formatarDataParaBanco(hoje);
      const ehHoje = dataStr === dataHojeStr;
      
      const agora = new Date();
      
      // ✅ CORRIGIDO: Converter para minutos totais do dia (ignorar timezone)
      // Isso funciona porque comparamos "minutos desde meia-noite"
      const minutosAgora = agora.getHours() * 60 + agora.getMinutes();
      
      console.log("🕐 Debug - Comparação de data:", { dataStr, dataHojeStr, ehHoje, minutosAgora });

      const horarios: HorarioDisponivel[] = HORARIOS.map((h) => {
        const [horaStr, minStr] = h.hora.split(":");
        const horaNum = parseInt(horaStr);
        const minNum = parseInt(minStr);
        const minutosHorario = horaNum * 60 + minNum;

        // ✅ CORRIGIDO: Verificar funcionamento PRIMEIRO
        if (funcionamento) {
          const inicioNum = parseInt(funcionamento.inicio.split(":")[0]);
          const fimNum = parseInt(funcionamento.fim.split(":")[0]);

          // Se fim é 21:00, permite 20:00 (que vai até 21:00)
          if (horaNum < inicioNum || horaNum > fimNum) {
            return { ...h, disponivel: false, motivo: "fora_funcionamento" };
          }
        }

        // ✅ DEPOIS verificar se está bloqueado
        if (horariosBloqueados.has(h.hora)) {
          return { ...h, disponivel: false, motivo: "bloqueado" };
        }

        // ✅ DEPOIS verificar se está reservado
        if (horariosReservados.has(h.hora)) {
          return { ...h, disponivel: false, motivo: "reservado" };
        }

        // ✅ POR ÚLTIMO verificar se é passado (mais importante)
        // Compara minutos totais do dia (funciona independente de timezone)
        if (ehHoje && minutosHorario <= minutosAgora) {
          return { ...h, disponivel: false, motivo: "passado" };
        }

        return { ...h, disponivel: true };
      });

      setHorariosDisponiveis(horarios);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os horários disponíveis");
    }
  }

  function selecionarHorario(hora: string) {
    // ✅ NOVO: Validar se o horário está disponível
    const horarioDisponivel = horariosDisponiveis.find((h) => h.hora === hora);
    if (horarioDisponivel && !horarioDisponivel.disponivel) {
      Alert.alert("Horário indisponível", `Este horário não está disponível (${horarioDisponivel.motivo})`);
      return;
    }

    const horarioIndex = horariosSelecionados.indexOf(hora);
    
    if (horarioIndex > -1) {
      const novosHorarios = horariosSelecionados.filter((h) => h !== hora);
      setHorariosSelecionados(novosHorarios);
    } else {
      const novosHorarios = [...horariosSelecionados, hora];
      novosHorarios.sort();
      
      let saoConsecutivos = true;
      if (novosHorarios.length > 1) {
        for (let i = 1; i < novosHorarios.length; i++) {
          const horaAtual = parseInt(novosHorarios[i].split(":")[0]);
          const horaAnterior = parseInt(novosHorarios[i - 1].split(":")[0]);
          
          if (horaAtual - horaAnterior !== 1) {
            saoConsecutivos = false;
            break;
          }
        }
      }
      
      if (!saoConsecutivos) {
        Alert.alert(
          "Horários não consecutivos",
          "Os horários selecionados não são seguidos. Faça reservas separadas para cada período.",
          [
            { text: "Cancelar", onPress: () => {}, style: "cancel" },
            { text: "Continuar", onPress: () => setHorariosSelecionados(novosHorarios) }
          ]
        );
        return;
      }
      
      setHorariosSelecionados(novosHorarios);
    }
  }

  async function confirmarReserva() {
    if (!quadraSelecionada || horariosSelecionados.length === 0) {
      Alert.alert("Atenção", "Selecione uma quadra e pelo menos um horário");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado para reservar");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("name, email")
        .eq("id", user.id)
        .single();

      const quadra = quadras.find((q) => q.id === quadraSelecionada);
      if (!quadra) return;

      // ✅ CORRIGIDO: Usar função de formatação sem UTC
      const dataFormatada = formatarDataParaBanco(dataSelecionada);

      const reservasParaCriar = horariosSelecionados.map((horario) => {
        const isNoturno = parseInt(horario.split(":")[0]) >= 18;
        const valor = quadra.preco_hora + (isNoturno ? quadra.adicional_noturno : 0);

        // ✅ CORRIGIDO: Salvar com timezone GMT-3 (-03:00)
        const timestampGMT3 = `${dataFormatada}T${horario}:00-03:00`;

        return {
          quadra_id: quadraSelecionada,
          user_id: user.id,
          empresa_id: academiaId,
          data: dataFormatada,
          horario: timestampGMT3,
          valor,
          status: "pendente",
        };
      });

      const { data: reservasData, error } = await supabase
        .from("reservas")
        .insert(reservasParaCriar)
        .select();

      if (error) throw error;

      if (!notificacaoEnviada) {
        setNotificacaoEnviada(true);
        
        try {
          const primeiraReserva = reservasData?.[0];
          if (primeiraReserva) {
            const horaInicio = horariosSelecionados[0];
            const ultimaHora = parseInt(horariosSelecionados[horariosSelecionados.length - 1].split(":")[0]);
            const horaFim = `${(ultimaHora + 1).toString().padStart(2, "0")}:00`;
            
          }
        } catch (error) {
          console.error("❌ Erro:", error);
        }
      }

      try {
        const horaInicio = horariosSelecionados[0];
        const ultimaHora2 = parseInt(horariosSelecionados[horariosSelecionados.length - 1].split(":")[0]);
        const horaFim2 = `${(ultimaHora2 + 1).toString().padStart(2, "0")}:00`;
        
        await sendEventConfirmationEmail(
          profile?.email || "",
          profile?.name || "Jogador",
          {
            type: "evento",
            title: `Reserva: ${quadra.nome} - ${quadra.tipo}`,
            date: dataSelecionada.toLocaleDateString("pt-BR"),
            time: `${horaInicio} até ${horaFim2}`,
            location: "Academia",
          }
        );
        console.log("✅ Email de confirmação enviado!");
      } catch (emailError) {
        console.error("❌ Erro ao enviar email:", emailError);
      }

      setModalVisible(false);

      Alert.alert(
        "Sucesso! 🎾",
        "Reserva solicitada! Você receberá um email com os detalhes.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error: any) {
      setModalVisible(false);
      setNotificacaoEnviada(false);

      if (error.code === '23505') {
        Alert.alert("Atenção", "Este horário já foi reservado. Por favor, escolha outro.");
        carregarHorariosDisponiveis();
      } else {
        Alert.alert("Erro", "Não foi possível criar a reserva. Tente novamente.");
      }
    }
  }

  function proximoDia() {
    const nova = new Date(dataSelecionada);
    nova.setDate(nova.getDate() + 1);
    setDataSelecionada(nova);
    setHorariosSelecionados([]);
  }

  function diaAnterior() {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    
    const nova = new Date(dataSelecionada);
    nova.setDate(nova.getDate() - 1);
    
    if (nova.getTime() < hoje.getTime()) {
      Alert.alert("Atenção", "Não é possível reservar para datas passadas");
      return;
    }
    
    setDataSelecionada(nova);
    setHorariosSelecionados([]);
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
      case "passado":
        return "Horário já passou";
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
        <BottomTabBar />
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
  const mostrarBotaoFixo = quadraSelecionada && horariosSelecionados.length > 0 && quadraAtual;
  
  let valorTotal = 0;
  horariosSelecionados.forEach((horario) => {
    const isNoturno = parseInt(horario.split(":")[0]) >= 18;
    valorTotal += quadraAtual?.preco_hora || 0;
    if (isNoturno) {
      valorTotal += quadraAtual?.adicional_noturno || 0;
    }
  });

  return (
    <View style={styles.container}>
      <AppHeader title="Reservar Quadra" showBack showNotifications={false} />
      
      <ScrollView style={styles.scrollView}>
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
                  setHorariosSelecionados([]);
                }}
              >
                <Text style={styles.quadraNome}>{quadra.nome}</Text>
                <Text style={styles.quadraTipo}>{quadra.tipo}</Text>
                <Text style={styles.quadraPreco}>
                  R$ {quadra.preco_hora.toFixed(2)}/h
                </Text>
                {quadra.coberta && (
                  <View style={styles.quadraBadge}>
                    <Ionicons name="umbrella" size={14} color="#6D4AFF" />
                    <Text style={styles.quadraBadgeText}>Coberta</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {quadraSelecionada && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Escolha a Data</Text>
            <View style={styles.dateSelector}>
              <TouchableOpacity style={styles.dateButton} onPress={diaAnterior}>
                <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
              </TouchableOpacity>
              <View style={styles.dateDisplay}>
                <Text style={styles.dateText}>{formatarData(dataSelecionada)}</Text>
              </View>
              <TouchableOpacity style={styles.dateButton} onPress={proximoDia}>
                <Ionicons name="chevron-forward" size={24} color="#6D4AFF" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {quadraSelecionada && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Escolha o Horário</Text>
            
            <View style={styles.legenda}>
              <View style={styles.legendaItem}>
                <View style={[styles.legendaBox, { backgroundColor: "#10B981" }]} />
                <Text style={styles.legendaText}>Disponível</Text>
              </View>
              <View style={styles.legendaItem}>
                <View style={[styles.legendaBox, { backgroundColor: "#6D4AFF" }]} />
                <Text style={styles.legendaText}>Selecionado</Text>
              </View>
              <View style={styles.legendaItem}>
                <View style={[styles.legendaBox, { backgroundColor: "#F59E0B" }]} />
                <Text style={styles.legendaText}>Reservado</Text>
              </View>
              <View style={styles.legendaItem}>
                <View style={[styles.legendaBox, { backgroundColor: "#9CA3AF" }]} />
                <Text style={styles.legendaText}>Indisponível</Text>
              </View>
            </View>

            <View style={styles.horariosGrid}>
              {horariosDisponiveis.map((horario) => {
                let backgroundColor = "#9CA3AF";
                
                if (horario.disponivel) {
                  backgroundColor = horariosSelecionados.includes(horario.hora) ? "#6D4AFF" : "#10B981";
                } else if (horario.motivo === "reservado") {
                  backgroundColor = "#F59E0B";
                }
                
                return (
                  <TouchableOpacity
                    key={horario.hora}
                    style={[
                      styles.horarioCard,
                      { backgroundColor },
                    ]}
                    onPress={() => {
                      if (horario.disponivel) {
                        selecionarHorario(horario.hora);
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
                    {horariosSelecionados.includes(horario.hora) && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color="#FFF"
                        style={styles.checkIcon}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {mostrarBotaoFixo && (
        <View style={styles.botaoFixoContainer}>
          <TouchableOpacity
            style={styles.botaoFixo}
            onPress={() => setModalVisible(true)}
          >
            <Text style={styles.botaoFixoText}>
              Confirmar ({horariosSelecionados.length}h - R$ {valorTotal.toFixed(2)})
            </Text>
            <Ionicons name="arrow-forward" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Ionicons name="checkmark-circle" size={64} color="#10B981" />
              <Text style={styles.modalTitle}>Confirmar Reserva</Text>
            </View>

            <View style={styles.modalContent}>
              <View style={styles.modalRow}>
                <Ionicons name="tennisball" size={24} color="#6D4AFF" />
                <View style={styles.modalRowContent}>
                  <Text style={styles.modalLabel}>Quadra</Text>
                  <Text style={styles.modalValue}>
                    {quadraAtual?.nome} - {quadraAtual?.tipo}
                  </Text>
                </View>
              </View>

              <View style={styles.modalRow}>
                <Ionicons name="calendar" size={24} color="#6D4AFF" />
                <View style={styles.modalRowContent}>
                  <Text style={styles.modalLabel}>Data</Text>
                  <Text style={styles.modalValue}>
                    {formatarData(dataSelecionada)}
                  </Text>
                </View>
              </View>

              <View style={styles.modalRow}>
                <Ionicons name="time" size={24} color="#6D4AFF" />
                <View style={styles.modalRowContent}>
                  <Text style={styles.modalLabel}>Horários</Text>
                  <Text style={styles.modalValue}>
                    {horariosSelecionados.length > 0 ? (() => {
                      let saoConsecutivos = true;
                      if (horariosSelecionados.length > 1) {
                        for (let i = 1; i < horariosSelecionados.length; i++) {
                          const horaAtual = parseInt(horariosSelecionados[i].split(":")[0]);
                          const horaAnterior = parseInt(horariosSelecionados[i - 1].split(":")[0]);
                          if (horaAtual - horaAnterior !== 1) {
                            saoConsecutivos = false;
                            break;
                          }
                        }
                      }
                      
                      if (saoConsecutivos) {
                        const ultimaHora = parseInt(horariosSelecionados[horariosSelecionados.length - 1].split(":")[0]) + 1;
                        const horaFim = `${String(ultimaHora).padStart(2, "0")}:00`;
                        return `${horariosSelecionados[0]} até ${horaFim}`;
                      } else {
                        return horariosSelecionados.join(", ");
                      }
                    })() : "Nenhum horário selecionado"}
                  </Text>
                </View>
              </View>

              <View style={styles.modalRow}>
                <Ionicons name="cash" size={24} color="#6D4AFF" />
                <View style={styles.modalRowContent}>
                  <Text style={styles.modalLabel}>Valor Total</Text>
                  <Text style={styles.modalValue}>
                    R$ {valorTotal.toFixed(2)}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalCancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirmButton}
                onPress={confirmarReserva}
              >
                <Text style={styles.modalConfirmButtonText}>Confirmar</Text>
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
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },
  quadraCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginRight: 12,
    width: 160,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  quadraCardSelected: {
    borderColor: "#6D4AFF",
    backgroundColor: "#F3F0FF",
  },
  quadraNome: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  quadraTipo: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
  },
  quadraPreco: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6D4AFF",
    marginTop: 8,
  },
  quadraBadge: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "#F3F0FF",
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  quadraBadgeText: {
    fontSize: 11,
    color: "#6D4AFF",
    marginLeft: 4,
    fontWeight: "600",
  },
  dateSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  dateButton: {
    padding: 8,
  },
  dateDisplay: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dateText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
    textAlign: "center",
  },
  legenda: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  legendaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendaBox: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendaText: {
    fontSize: 11,
    color: "#6B7280",
  },
  horariosGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 8,
    justifyContent: "flex-start",
  },
  horarioCard: {
    width: "22%",
    aspectRatio: 1,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    marginHorizontal: 2,
  },
  horarioText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  checkIcon: {
    position: "absolute",
    top: 4,
    right: 4,
  },
  botaoFixoContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  botaoFixo: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  botaoFixoText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    width: "85%",
    maxHeight: "80%",
    overflow: "hidden",
  },
  modalHeader: {
    alignItems: "center",
    paddingVertical: 20,
    backgroundColor: "#F9FAFB",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginTop: 12,
  },
  modalContent: {
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  modalRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
    gap: 12,
  },
  modalRowContent: {
    flex: 1,
  },
  modalLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  modalValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
  },
  modalCancelButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  modalConfirmButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#6D4AFF",
    alignItems: "center",
  },
  modalConfirmButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
});
