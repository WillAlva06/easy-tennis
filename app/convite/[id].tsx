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
  data: string;
  local: string;
  categorias: string[];
  tipo_aula: string;
  duracao: number;
  preco: number;
  descricao: string | null;
  vagas_disponiveis: number;
  vagas_ocupadas: number;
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

      // Buscar convite
      const { data: conviteData, error: conviteError } = await supabase
        .from("convites_aula")
        .select("*")
        .eq("id", id)
        .single();

      if (conviteError) throw conviteError;

      // Buscar dados do professor
      const { data: professorData } = await supabase
        .from("profiles")
        .select("name, email, telefone, whatsapp")
        .eq("id", conviteData.professor_id)
        .single();

      // Buscar minha inscrição (se existir)
      const { data: respostaData } = await supabase
        .from("convite_aula_aceites")
        .select("status")
        .eq("convite_id", id)
        .eq("aluno_id", user.id)
        .maybeSingle();

      setConvite({
        ...conviteData,
        professor: professorData || undefined,
        minha_resposta: respostaData || undefined,
      });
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
      if (status === "aceito" && convite.vagas_ocupadas >= convite.vagas_disponiveis) {
        Alert.alert("Aviso", "Não há mais vagas disponíveis para esta aula");
        return;
      }

      // Criar inscrição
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

      Alert.alert(
        "Sucesso! \ud83c\udfbe",
        status === "aceito"
          ? "Inscri\u00e7\u00e3o enviada! Aguarde aprova\u00e7\u00e3o do professor."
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
    const data = new Date(dataStr);
    return data.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }

  function formatarHora(dataStr: string): string {
    const data = new Date(dataStr);
    return data.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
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

  const vagasRestantes = convite.vagas_disponiveis - convite.vagas_ocupadas;
  const jaRespondeu = !!convite.minha_resposta;
  const statusInscricao = convite.minha_resposta?.status;
  const aceitou = statusInscricao === "pendente" || statusInscricao === "aprovado";
  const conviteFechado = convite.status === "fechado" || vagasRestantes <= 0;

  return (
    <View style={styles.container}>
      <AppHeader title="Detalhes do Convite" subtitle="Convite para aula" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Status Badge */}
        {jaRespondeu && (
          <View
            style={[
              styles.statusBadge,
              statusInscricao === "pendente" ? styles.statusPendente :
              statusInscricao === "aprovado" ? styles.statusAceito :
              styles.statusRecusado,
            ]}
          >
            <Ionicons
              name={
                statusInscricao === "pendente" ? "time" :
                statusInscricao === "aprovado" ? "checkmark-circle" :
                "close-circle"
              }
              size={20}
              color="#FFF"
            />
            <Text style={styles.statusText}>
              {statusInscricao === "pendente" && "Inscri\u00e7\u00e3o pendente de aprova\u00e7\u00e3o"}
              {statusInscricao === "aprovado" && "Inscri\u00e7\u00e3o aprovada!"}
              {statusInscricao === "recusado" && "Voc\u00ea recusou este convite"}
            </Text>
          </View>
        )}

        {/* Professor Info */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="person-circle-outline" size={32} color="#6D4AFF" />
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Professor</Text>
              <View style={styles.professorNameRow}>
                <Text style={styles.professorName}>
                  {convite.professor?.name || "Professor"}
                </Text>
                <TouchableOpacity
                  style={styles.verPerfilButton}
                  onPress={() => {
                    router.push({
                      pathname: "/perfil-empresa/[id]",
                      params: { id: convite.professor_id }
                    });
                  }}
                >
                  <Text style={styles.verPerfilText}>Ver perfil</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Contato do Professor */}
          {(convite.professor?.telefone || convite.professor?.whatsapp || convite.professor?.email) && (
            <View style={styles.contatoContainer}>
              <Text style={styles.contatoTitle}>Falar com professor</Text>
              
              {convite.professor?.whatsapp && (
                <TouchableOpacity
                  style={styles.contatoButton}
                  onPress={() => {
                    const numero = convite.professor?.whatsapp?.replace(/\D/g, '');
                    const url = `https://wa.me/55${numero}`;
                    Alert.alert(
                      "WhatsApp",
                      "Abrir conversa no WhatsApp?",
                      [
                        { text: "Cancelar", style: "cancel" },
                        { text: "Abrir", onPress: async () => {
                          const { Linking } = await import('react-native');
                          Linking.openURL(url).catch(() => {
                            Alert.alert("Erro", "Não foi possível abrir o WhatsApp");
                          });
                        }}
                      ]
                    );
                  }}
                >
                  <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
                  <Text style={styles.contatoText}>{convite.professor.whatsapp}</Text>
                  <Text style={styles.contatoHint}>(WhatsApp)</Text>
                </TouchableOpacity>
              )}

              {convite.professor?.telefone && !convite.professor?.whatsapp && (
                <TouchableOpacity style={styles.contatoButton}>
                  <Ionicons name="call-outline" size={20} color="#6D4AFF" />
                  <Text style={styles.contatoText}>{convite.professor.telefone}</Text>
                </TouchableOpacity>
              )}

              {convite.professor?.email && (
                <TouchableOpacity style={styles.contatoButton}>
                  <Ionicons name="mail-outline" size={20} color="#6D4AFF" />
                  <Text style={styles.contatoText}>{convite.professor.email}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* Detalhes da Aula */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Detalhes da Aula</Text>

          <View style={styles.detailRow}>
            <Ionicons name="calendar-outline" size={20} color="#6B7280" />
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Data e Hora</Text>
              <Text style={styles.detailValue}>
                {formatarData(convite.data)}
              </Text>
              <Text style={styles.detailValue}>{formatarHora(convite.data)}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={20} color="#6B7280" />
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Local</Text>
              <Text style={styles.detailValue}>{convite.local}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="people-outline" size={20} color="#6B7280" />
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Tipo de Aula</Text>
              <Text style={styles.detailValue}>{convite.tipo_aula}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={20} color="#6B7280" />
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Duração</Text>
              <Text style={styles.detailValue}>{convite.duracao} minutos</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="pricetag-outline" size={20} color="#6B7280" />
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Preço (por pessoa)</Text>
              <Text style={styles.detailValue}>
                R$ {convite.preco.toFixed(2)}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="ribbon-outline" size={20} color="#6B7280" />
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Categorias</Text>
              <Text style={styles.detailValue}>
                {convite.categorias.join(", ")}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="people-circle-outline" size={20} color="#6B7280" />
            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Vagas</Text>
              <Text style={styles.detailValue}>
                {vagasRestantes} de {convite.vagas_disponiveis} disponíveis
              </Text>
            </View>
          </View>
        </View>

        {/* Descrição */}
        {convite.descricao && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Descrição</Text>
            <Text style={styles.descricao}>{convite.descricao}</Text>
          </View>
        )}

        {/* Botões de Ação */}
        {!jaRespondeu && !conviteFechado && (
          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={[styles.button, styles.buttonRecusar]}
              onPress={() => handleResposta("recusado")}
              disabled={respondendo}
            >
              <Ionicons name="close-circle-outline" size={24} color="#EF4444" />
              <Text style={[styles.buttonText, styles.buttonTextRecusar]}>
                Recusar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.buttonAceitar]}
              onPress={() => handleResposta("aceito")}
              disabled={respondendo}
            >
              {respondendo ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={24} color="#FFF" />
                  <Text style={styles.buttonText}>Aceitar</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {conviteFechado && !jaRespondeu && (
          <View style={styles.warningCard}>
            <Ionicons name="alert-circle" size={24} color="#F59E0B" />
            <Text style={styles.warningText}>
              Este convite não está mais disponível
            </Text>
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
    backgroundColor: "#F3F4F6",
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
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
  },
  statusPendente: {
    backgroundColor: "#F59E0B",
  },
  statusAceito: {
    backgroundColor: "#10B981",
  },
  statusRecusado: {
    backgroundColor: "#EF4444",
  },
  statusText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "600",
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cardHeaderText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#9CA3AF",
    textTransform: "uppercase",
    marginBottom: 8,
  },
  professorName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
    gap: 12,
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#9CA3AF",
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  descricao: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
  actionsContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  button: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  buttonAceitar: {
    backgroundColor: "#6D4AFF",
  },
  buttonRecusar: {
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#EF4444",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  buttonTextRecusar: {
    color: "#EF4444",
  },
  warningCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    padding: 16,
    borderRadius: 12,
    gap: 12,
    marginTop: 8,
  },
  warningText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#92400E",
  },
  contatoContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  contatoTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#9CA3AF",
    marginBottom: 12,
  },
  contatoButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  contatoText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  contatoHint: {
    fontSize: 12,
    color: "#9CA3AF",
    marginLeft: 4,
  },
  professorNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  verPerfilButton: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#6D4AFF",
  },
  verPerfilText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6D4AFF",
  },
});
