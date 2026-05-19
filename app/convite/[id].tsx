// app/convite/[id].tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

interface Convite {
  id: string;
  professor_id: string;
  data_aula?: string;
  horario?: string;
  local?: string;
  localizacao?: string; // Para clínicas
  titulo?: string; // Para clínicas
  data_hora?: string; // Para clínicas (timestamp)
  categorias?: string[];
  tipo_aula?: string;
  duracao?: number;
  duracao_minutos?: number; // Para clínicas
  preco?: number | string;
  descricao?: string | null;
  vagas_disponiveis: number;
  vagas_total: number;
  status: string;
  professor?: {
    name: string;
    email: string;
    telefone?: string;
    whatsapp?: string;
  };
  minha_resposta?: {
    status: string;
  };
}

export default function ConviteDetalhesScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [convite, setConvite] = useState<Convite | null>(null);
  const [respondendo, setRespondendo] = useState(false);
  const [isClinica, setIsClinica] = useState(false);
  const [inscritos, setInscritos] = useState(0);

  useEffect(() => {
    loadConvite();
  }, [id]);

  async function loadConvite() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        router.back();
        return;
      }

      // Tentar buscar como aula primeiro
      let conviteData = null;
      let isClinica = false;
      
      const { data: aulaData } = await supabase
        .from("convites_aula")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (aulaData) {
        conviteData = aulaData;
      } else {
        // Se não encontrou aula, tentar como clínica
        const { data: clinicaData } = await supabase
          .from("clinicas")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        
        if (clinicaData) {
          conviteData = clinicaData;
          isClinica = true;
        } else {
          throw new Error("Convite não encontrado");
        }
      }

      // Buscar dados do professor
      const { data: professorData } = await supabase
        .from("profiles")
        .select("name, email, telefone, whatsapp")
        .eq("id", conviteData.professor_id)
        .single();

      // Buscar minha inscrição (se existir)
      let respostaData = null;
      if (isClinica) {
        const { data } = await supabase
          .from("clinica_inscricoes")
          .select("status")
          .eq("clinica_id", id)
          .eq("aluno_id", user.id)
          .maybeSingle();
        respostaData = data;
      } else {
        const { data } = await supabase
          .from("convite_aula_aceites")
          .select("status")
          .eq("convite_id", id)
          .eq("aluno_id", user.id)
          .maybeSingle();
        respostaData = data;
      }

      setConvite({
        ...conviteData,
        professor: professorData || undefined,
        minha_resposta: respostaData || undefined,
      });
      setIsClinica(isClinica);

      // Contar inscritos (apenas aprovados)
      if (isClinica) {
        const { count } = await supabase
          .from("clinica_inscricoes")
          .select("id", { count: "exact", head: true })
          .eq("clinica_id", id)
          .eq("status", "aprovado");
        setInscritos(count || 0);
      } else {
        const { count } = await supabase
          .from("convite_aula_aceites")
          .select("id", { count: "exact", head: true })
          .eq("convite_id", id)
          .eq("status", "aprovado");
        setInscritos(count || 0);
      }
    } catch (error: any) {
      Alert.alert("Erro", error.message || "Não foi possível carregar o convite");
      router.back();
    } finally {
      setLoading(false);
    }
  }

  async function handleResposta(status: "aceito" | "recusado") {
    if (!convite) return;

    setRespondendo(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }

      // Verificar se já respondeu
      if (convite.minha_resposta) {
        Alert.alert(
          "Aviso",
          `Você já ${convite.minha_resposta.status === "aceito" ? "aceitou" : "recusou"} este convite`
        );
        return;
      }

      // Verificar vagas disponíveis
      if (status === "aceito" && convite.vagas_disponiveis <= 0) {
        Alert.alert("Aviso", "Não há mais vagas disponíveis para esta aula");
        return;
      }

      // Criar inscrição
      if (isClinica) {
        const { error } = await supabase.from("clinica_inscricoes").insert({
          clinica_id: convite.id,
          aluno_id: user.id,
          status: status === "aceito" ? "pendente" : "recusado",
          pagamento_status: "pendente",
        });
        if (error) throw error;

        // Criar notificação para o professor
        await supabase.from("notificacoes").insert({
          user_id: convite.professor_id,
          tipo: status === "aceito" ? "clinica_confirmada" : "clinica_recusada",
          titulo:
            status === "aceito"
              ? "Inscrição em clínica confirmada! 🎉"
              : "Inscrição em clínica recusada",
          mensagem:
            status === "aceito"
              ? `Um aluno se inscreveu na sua clínica "${convite.titulo || 'Clínica'}" em ${convite.localizacao || 'local desconhecido'}`
              : `Um aluno recusou a inscrição na sua clínica "${convite.titulo || 'Clínica'}"`,
          data: {
            clinica_id: convite.id,
            aluno_id: user.id,
          },
        });
      } else {
        const { error } = await supabase.from("convite_aula_aceites").insert({
          convite_id: convite.id,
          aluno_id: user.id,
          status: status === "aceito" ? "pendente" : "recusado",
          pagamento_status: "pendente",
        });

        if (error) throw error;

        // Criar notificação para o professor
        await supabase.from("notificacoes").insert({
          user_id: convite.professor_id,
          tipo: status === "aceito" ? "aula_confirmada" : "aula_recusada",
          titulo:
            status === "aceito"
              ? "Convite aceito! 🎉"
              : "Convite recusado",
          mensagem:
            status === "aceito"
              ? `Um aluno aceitou seu convite para aula em ${convite.local}`
              : `Um aluno recusou seu convite para aula em ${convite.local}`,
          data: {
            convite_id: convite.id,
            aluno_id: user.id,
          },
        });
      }

      Alert.alert(
        "Sucesso! 🎾",
        status === "aceito"
          ? "Inscrição enviada! Aguarde aprovação do professor."
          : "Convite recusado.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert("Erro", error.message || "Não foi possível responder o convite");
    } finally {
      setRespondendo(false);
    }
  }

  function formatarData(dataStr: string): string {
    try {
      if (!dataStr) return 'Data inválida';
      // Espera formato YYYY-MM-DD
      const [ano, mes, dia] = dataStr.split('-');
      if (!ano || !mes || !dia) return 'Data inválida';
      const data = new Date(parseInt(ano), parseInt(mes) - 1, parseInt(dia));
      if (isNaN(data.getTime())) {
        return 'Data inválida';
      }
      return data.toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
    } catch (e) {
      return 'Data inválida';
    }
  }

  function formatarHora(horaStr: string): string {
    try {
      if (!horaStr) return '--:--';
      // Espera formato HH:MM ou HH:MM:SS
      return horaStr.substring(0, 5);
    } catch (e) {
      return '--:--';
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Detalhes do Convite" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!convite) {
    return (
      <View style={styles.container}>
        <AppHeader title="Detalhes do Convite" showBack />
        <View style={styles.emptyContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyText}>Convite não encontrado</Text>
        </View>
      </View>
    );
  }

  const vagasRestantes = Math.max(0, (convite.vagas_total || 1) - inscritos);
  const jaRespondeu = !!convite.minha_resposta;
  const statusInscricao = convite.minha_resposta?.status;
  const aceitou = statusInscricao === "pendente" || statusInscricao === "aprovado";
  const conviteFechado = convite.status === "fechado" || vagasRestantes <= 0;

  return (
    <View style={styles.container}>
      <AppHeader title="Detalhes do Convite" subtitle="Convite para aula" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Status Badge */}
        <View style={styles.statusContainer}>
          <View style={[styles.statusBadge, { backgroundColor: conviteFechado ? "#EF4444" : "#10B981" }]}>
            <Ionicons name={conviteFechado ? "close-circle" : "checkmark-circle"} size={16} color="#FFF" />
            <Text style={styles.statusText}>{conviteFechado ? "Fechado" : "Disponível"}</Text>
          </View>
        </View>

        {/* Detalhes da Aula/Clínica */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{isClinica ? convite.titulo : `Aula ${convite.tipo_aula}`}</Text>
          
          <View style={styles.detalhesGrid}>
            <View style={styles.detalheItem}>
              <Ionicons name="calendar" size={20} color="#6D4AFF" />
              <Text style={styles.detalheLabel}>Data</Text>
              <Text style={styles.detalheValor}>
                {isClinica 
                  ? (convite.data_hora ? new Date(convite.data_hora).toLocaleDateString("pt-BR") : "N/A")
                  : formatarData(convite.data_aula || "")}
              </Text>
            </View>

            <View style={styles.detalheItem}>
              <Ionicons name="time" size={20} color="#6D4AFF" />
              <Text style={styles.detalheLabel}>Horário</Text>
              <Text style={styles.detalheValor}>
                {isClinica 
                  ? (convite.data_hora ? new Date(convite.data_hora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "N/A")
                  : formatarHora(convite.horario || "")}
              </Text>
            </View>

            <View style={styles.detalheItem}>
              <Ionicons name="location" size={20} color="#6D4AFF" />
              <Text style={styles.detalheLabel}>Local</Text>
              <Text style={styles.detalheValor}>{convite.local || convite.localizacao || "N/A"}</Text>
            </View>

            <View style={styles.detalheItem}>
              <Ionicons name="time" size={20} color="#6D4AFF" />
              <Text style={styles.detalheLabel}>Duração</Text>
              <Text style={styles.detalheValor}>{convite.duracao || convite.duracao_minutos || 0} min</Text>
            </View>

            <View style={styles.detalheItem}>
              <Ionicons name="cash" size={20} color="#6D4AFF" />
              <Text style={styles.detalheLabel}>Preço</Text>
              <Text style={styles.detalheValor}>R$ {convite.preco || "0,00"}</Text>
            </View>

            <View style={styles.detalheItem}>
              <Ionicons name="people" size={20} color="#6D4AFF" />
              <Text style={styles.detalheLabel}>Vagas</Text>
              <Text style={styles.detalheValor}>{vagasRestantes}/{convite.vagas_total}</Text>
            </View>
          </View>

          {convite.descricao && (
            <View style={styles.descricaoContainer}>
              <Text style={styles.descricaoLabel}>Descrição</Text>
              <Text style={styles.descricaoTexto}>{convite.descricao}</Text>
            </View>
          )}
        </View>

        {/* Professor */}
        {convite.professor && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Professor</Text>
            <View style={styles.professorContainer}>
              <View>
                <Text style={styles.professorNome}>{convite.professor.name}</Text>
                <Text style={styles.professorEmail}>{convite.professor.email}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Minha Resposta */}
        {jaRespondeu && (
          <View style={[styles.card, { backgroundColor: aceitou ? "#ECFDF5" : "#FEF2F2" }]}>
            <Text style={[styles.cardTitle, { color: aceitou ? "#059669" : "#DC2626" }]}>
              {aceitou ? "✓ Você aceitou este convite" : "✗ Você recusou este convite"}
            </Text>
          </View>
        )}

        {/* Botões de Ação */}
        {!jaRespondeu && !conviteFechado && (
          <View style={styles.botoesContainer}>
            <TouchableOpacity
              style={[styles.botao, styles.botaoAceitar]}
              onPress={() => handleResposta("aceito")}
              disabled={respondendo}
            >
              <Ionicons name="checkmark-circle" size={20} color="#FFF" />
              <Text style={styles.botaoTexto}>Aceitar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.botao, styles.botaoRecusar]}
              onPress={() => handleResposta("recusado")}
              disabled={respondendo}
            >
              <Ionicons name="close-circle" size={20} color="#FFF" />
              <Text style={styles.botaoTexto}>Recusar</Text>
            </TouchableOpacity>
          </View>
        )}

        {conviteFechado && (
          <View style={styles.card}>
            <Text style={styles.avisoTexto}>Este convite não está mais disponível para inscrições.</Text>
          </View>
        )}
      </ScrollView>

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
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 12,
    textAlign: "center",
  },
  content: {
    padding: 16,
    paddingBottom: 100,
  },
  statusContainer: {
    marginBottom: 16,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  statusText: {
    color: "#FFF",
    marginLeft: 8,
    fontWeight: "600",
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  detalhesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 16,
  },
  detalheItem: {
    width: "50%",
    marginBottom: 16,
    paddingRight: 8,
  },
  detalheLabel: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 4,
  },
  detalheValor: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 2,
  },
  descricaoContainer: {
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 12,
  },
  descricaoLabel: {
    fontSize: 12,
    color: "#9CA3AF",
    marginBottom: 8,
  },
  descricaoTexto: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
  professorContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  professorNome: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  professorEmail: {
    fontSize: 13,
    color: "#9CA3AF",
    marginTop: 4,
  },
  botoesContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  botao: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  botaoAceitar: {
    backgroundColor: "#10B981",
  },
  botaoRecusar: {
    backgroundColor: "#EF4444",
  },
  botaoTexto: {
    color: "#FFF",
    fontWeight: "600",
    fontSize: 14,
  },
  avisoTexto: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
  },
});
