// app/empresa/professor/notificacoes.tsx - Tela de Notificações para Professores
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

interface Notificacao {
  id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  reserva_id: string | null;
  lida: boolean;
  created_at: string;
}

export default function NotificacoesProfessorScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);

  useEffect(() => {
    carregarNotificacoes();
  }, []);

  async function carregarNotificacoes() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("notificacoes")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setNotificacoes(data || []);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar as notificações");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function marcarComoLida(notificacaoId: string) {
    try {
      const { error } = await supabase
        .from("notificacoes")
        .update({ lida: true })
        .eq("id", notificacaoId);

      if (error) throw error;

      // Atualizar localmente
      setNotificacoes((prev) =>
        prev.map((n) => (n.id === notificacaoId ? { ...n, lida: true } : n))
      );
    } catch (error) {
    }
  }

  async function marcarTodasComoLidas() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("notificacoes")
        .update({ lida: true })
        .eq("user_id", user.id)
        .eq("lida", false);

      if (error) throw error;

      // Atualizar localmente
      setNotificacoes((prev) => prev.map((n) => ({ ...n, lida: true })));

      Alert.alert("Sucesso", "Todas as notificações foram marcadas como lidas");
    } catch (error) {
      Alert.alert("Erro", "Não foi possível marcar as notificações");
    }
  }

  function handleNotificacaoPress(notificacao: Notificacao) {
    // Marcar como lida
    if (!notificacao.lida) {
      marcarComoLida(notificacao.id);
    }

    // Navegar para o dashboard do professor
    router.push("/empresa/professor/dashboard");
  }

  function getIconeNotificacao(tipo: string) {
    switch (tipo) {
      case "reserva_nova":
        return { name: "calendar", color: "#3B82F6" };
      case "reserva_confirmada":
        return { name: "checkmark-circle", color: "#10B981" };
      case "reserva_cancelada":
        return { name: "close-circle", color: "#EF4444" };
      default:
        return { name: "notifications", color: "#6D4AFF" };
    }
  }

  function formatarData(dataStr: string) {
    const data = new Date(dataStr);
    const agora = new Date();
    const diffMs = agora.getTime() - data.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHoras = Math.floor(diffMs / 3600000);
    const diffDias = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Agora";
    if (diffMins < 60) return `${diffMins}min atrás`;
    if (diffHoras < 24) return `${diffHoras}h atrás`;
    if (diffDias < 7) return `${diffDias}d atrás`;

    return data.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
    });
  }

  function renderNotificacao({ item }: { item: Notificacao }) {
    const icone = getIconeNotificacao(item.tipo);

    return (
      <TouchableOpacity
        style={[
          styles.notificacaoCard,
          !item.lida && styles.notificacaoNaoLida,
        ]}
        onPress={() => handleNotificacaoPress(item)}
      >
        <View
          style={[styles.iconContainer, { backgroundColor: icone.color + "20" }]}
        >
          <Ionicons name={icone.name as any} size={24} color={icone.color} />
        </View>

        <View style={styles.notificacaoContent}>
          <View style={styles.notificacaoHeader}>
            <Text style={styles.notificacaoTitulo}>{item.titulo}</Text>
            {!item.lida && <View style={styles.badgeNaoLida} />}
          </View>

          <Text style={styles.notificacaoMensagem}>{item.mensagem}</Text>

          <Text style={styles.notificacaoData}>
            {formatarData(item.created_at)}
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Notificações" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  const naoLidas = notificacoes.filter((n) => !n.lida).length;

  return (
    <View style={styles.container}>
      <AppHeader title="Notificações" showBack />

      {notificacoes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="notifications-off-outline" size={80} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Nenhuma notificação</Text>
          <Text style={styles.emptyText}>
            Você será notificado quando houver novos convites ou atualizações
          </Text>
        </View>
      ) : (
        <>
          {naoLidas > 0 && (
            <View style={styles.headerActions}>
              <View style={styles.badgeContainer}>
                <View style={styles.badgeCount}>
                  <Text style={styles.badgeCountText}>{naoLidas}</Text>
                </View>
                <Text style={styles.naoLidasText}>
                  {naoLidas === 1 ? "nova notificação" : "novas notificações"}
                </Text>
              </View>
              <TouchableOpacity onPress={marcarTodasComoLidas}>
                <Text style={styles.marcarTodasButton}>Marcar todas como lidas</Text>
              </TouchableOpacity>
            </View>
          )}

          <FlatList
            data={notificacoes}
            renderItem={renderNotificacao}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  carregarNotificacoes();
                }}
                colors={["#6D4AFF"]}
              />
            }
          />
        </>
      )}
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
    padding: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 24,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
  headerActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  badgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  badgeCount: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  badgeCountText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
  },
  naoLidasText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  marcarTodasButton: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  notificacaoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  notificacaoNaoLida: {
    backgroundColor: "#F5F3FF",
    borderLeftWidth: 4,
    borderLeftColor: "#6D4AFF",
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  notificacaoContent: {
    flex: 1,
  },
  notificacaoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  notificacaoTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    flex: 1,
  },
  badgeNaoLida: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#6D4AFF",
    marginLeft: 8,
  },
  notificacaoMensagem: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
    marginBottom: 8,
  },
  notificacaoData: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "500",
  },
});
