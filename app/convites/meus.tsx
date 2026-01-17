// app/convites/meus.tsx
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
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

interface Convite {
  id: string;
  professor_id: string;
  professor_nome: string;
  data_aula: string;
  horario: string;
  local?: string;
  mensagem?: string;
  status: string;
  created_at: string;
  respondido_em?: string;
}

export default function MeusConvitesScreen() {
  const [loading, setLoading] = useState(true);
  const [convites, setConvites] = useState<Convite[]>([]);
  const [filtro, setFiltro] = useState<"pendentes" | "todos">("pendentes");
  const [isJogadorPremium, setIsJogadorPremium] = useState(false);

  useEffect(() => {
    verificarPlano();
    carregarConvites();
  }, [filtro]);

  async function verificarPlano() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data } = await supabase
        .from("profiles")
        .select("plano_atual, empresa_tipo")
        .eq("id", user.id)
        .single();

      setIsJogadorPremium(
        data?.empresa_tipo === "jogador" && data?.plano_atual === "premium"
      );
    } catch (error) {
    }
  }

  async function carregarConvites() {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      let query = supabase
        .from("convites_aula")
        .select(`
          *,
          profiles!convites_aula_professor_id_fkey(name)
        `)
        .eq("jogador_id", user.id);

      if (filtro === "pendentes") {
        query = query.eq("status", "pendente");
      }

      query = query.order("created_at", { ascending: false });

      const { data, error } = await query;

      if (error) throw error;

      const convitesFormatados = (data || []).map((c: any) => ({
        id: c.id,
        professor_id: c.professor_id,
        professor_nome: c.profiles?.name || "Professor",
        data_aula: c.data_aula,
        horario: c.horario,
        local: c.local,
        mensagem: c.mensagem,
        status: c.status,
        created_at: c.created_at,
        respondido_em: c.respondido_em,
      }));

      setConvites(convitesFormatados);
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar os convites");
    } finally {
      setLoading(false);
    }
  }

  async function cancelarConvite(conviteId: string) {
    Alert.alert(
      "Cancelar Convite",
      "Deseja realmente cancelar este convite?",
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

  function formatarData(data: string) {
    const [ano, mes, dia] = data.split("-");
    return `${dia}/${mes}/${ano}`;
  }

  function getStatusColor(status: string) {
    const cores: { [key: string]: string } = {
      pendente: "#F59E0B",
      aceito: "#10B981",
      recusado: "#EF4444",
      cancelado: "#6B7280",
    };
    return cores[status] || "#999";
  }

  function getStatusLabel(status: string) {
    const labels: { [key: string]: string } = {
      pendente: "Pendente",
      aceito: "Aceito",
      recusado: "Recusado",
      cancelado: "Cancelado",
    };
    return labels[status] || status;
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

  if (!isJogadorPremium) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meus Convites" showBack />
        <View style={styles.premiumContainer}>
          <Ionicons name="lock-closed" size={64} color="#F59E0B" />
          <Text style={styles.premiumTitle}>Recurso Premium</Text>
          <Text style={styles.premiumText}>
            Faça upgrade para Premium para enviar e gerenciar convites
          </Text>
          <TouchableOpacity
            style={styles.botaoUpgrade}
            onPress={() => router.back()}
          >
            <Text style={styles.botaoUpgradeText}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Meus Convites"
        subtitle="Convites enviados para professores"
        showBack
      />

      {/* Filtros */}
      <View style={styles.filtrosContainer}>
        <TouchableOpacity
          style={[
            styles.filtroBtn,
            filtro === "pendentes" && styles.filtroBtnAtivo,
          ]}
          onPress={() => setFiltro("pendentes")}
        >
          <Text
            style={[
              styles.filtroBtnText,
              filtro === "pendentes" && styles.filtroBtnTextAtivo,
            ]}
          >
            Pendentes
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filtroBtn, filtro === "todos" && styles.filtroBtnAtivo]}
          onPress={() => setFiltro("todos")}
        >
          <Text
            style={[
              styles.filtroBtnText,
              filtro === "todos" && styles.filtroBtnTextAtivo,
            ]}
          >
            Todos
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Botão Novo Convite */}
        <TouchableOpacity
          style={styles.botaoNovo}
          onPress={() => router.push("/professor" as any)}
        >
          <Ionicons name="add-circle" size={24} color="#6D4AFF" />
          <Text style={styles.botaoNovoText}>Buscar Professores</Text>
        </TouchableOpacity>

        {convites.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="mail-outline" size={64} color="#CCC" />
            <Text style={styles.emptyText}>
              {filtro === "pendentes"
                ? "Nenhum convite pendente"
                : "Nenhum convite encontrado"}
            </Text>
            <Text style={styles.emptySubtext}>
              Busque professores e envie convites de aula
            </Text>
          </View>
        ) : (
          convites.map((convite) => (
            <View key={convite.id} style={styles.conviteCard}>
              <View style={styles.conviteHeader}>
                <View style={styles.conviteInfo}>
                  <Text style={styles.conviteProfessor}>
                    {convite.professor_nome}
                  </Text>
                  <Text style={styles.conviteData}>
                    {formatarData(convite.data_aula)} às {convite.horario}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(convite.status) + "20" },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: getStatusColor(convite.status) },
                    ]}
                  >
                    {getStatusLabel(convite.status)}
                  </Text>
                </View>
              </View>

              {convite.local && (
                <View style={styles.detalheItem}>
                  <Ionicons name="location-outline" size={16} color="#6B7280" />
                  <Text style={styles.detalheText}>{convite.local}</Text>
                </View>
              )}

              {convite.mensagem && (
                <View style={styles.mensagemContainer}>
                  <Text style={styles.mensagemTexto}>{convite.mensagem}</Text>
                </View>
              )}

              {/* Ações */}
              {convite.status === "pendente" && (
                <TouchableOpacity
                  style={styles.botaoCancelar}
                  onPress={() => cancelarConvite(convite.id)}
                >
                  <Ionicons name="close-circle" size={18} color="#EF4444" />
                  <Text style={styles.botaoCancelarText}>Cancelar Convite</Text>
                </TouchableOpacity>
              )}

              {convite.status === "aceito" && (
                <TouchableOpacity
                  style={styles.botaoContato}
                  onPress={() =>
                    router.push(`/professor/${convite.professor_id}` as any)
                  }
                >
                  <Ionicons name="chatbubble-outline" size={18} color="#10B981" />
                  <Text style={styles.botaoContatoText}>
                    Entrar em Contato
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ))
        )}
      </ScrollView>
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
  premiumContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  premiumTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    marginTop: 16,
  },
  premiumText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 8,
  },
  botaoUpgrade: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    marginTop: 24,
  },
  botaoUpgradeText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  filtrosContainer: {
    flexDirection: "row",
    padding: 16,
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
    alignItems: "center",
  },
  filtroBtnAtivo: {
    backgroundColor: "#6D4AFF",
  },
  filtroBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  filtroBtnTextAtivo: {
    color: "#FFF",
  },
  scrollContent: {
    padding: 16,
  },
  botaoNovo: {
    backgroundColor: "#EEF2FF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#6D4AFF",
    borderStyle: "dashed",
  },
  botaoNovoText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#6B7280",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 8,
    textAlign: "center",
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
    alignItems: "flex-start",
    marginBottom: 12,
  },
  conviteInfo: {
    flex: 1,
  },
  conviteProfessor: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  conviteData: {
    fontSize: 14,
    color: "#6B7280",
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
  detalheItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 8,
  },
  detalheText: {
    fontSize: 14,
    color: "#6B7280",
  },
  mensagemContainer: {
    backgroundColor: "#F9FAFB",
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  mensagemTexto: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20,
  },
  botaoCancelar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#EF4444",
  },
  botaoCancelarText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#EF4444",
  },
  botaoContato: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#ECFDF5",
  },
  botaoContatoText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#10B981",
  },
});
