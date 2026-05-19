// app/notificacoes.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../components/AppHeader";
import { supabase } from "../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

interface Notificacao {
  id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  data: any;
  reserva_id?: string | null;
  lida: boolean;
  created_at: string;
}

export default function NotificacoesScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);

  useEffect(() => {
    loadNotificacoes();
  }, []);

  async function loadNotificacoes() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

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

  async function marcarComoLida(id: string) {
    try {
      const { error } = await supabase
        .from("notificacoes")
        .update({ lida: true })
        .eq("id", id);

      if (error) throw error;

      // Atualizar localmente
      setNotificacoes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, lida: true } : n))
      );
    } catch (error) {
      console.error("Erro ao marcar como lida:", error);
    }
  }

  async function marcarTodasComoLidas() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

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

    // ✅ CORRIGIDO: Adicionar try/catch para capturar erros de navegação
    try {
      // Navegar baseado no tipo
      switch (notificacao.tipo) {
        case "partida_ranking":
        case "partida_pendente":
        case "partida_confirmada":
        case "partida_contestada":
        case "partida_torneio":
          // Ir para feed de partidas
          router.push("/feed-partidas" as any);
          break;
        
        case "ranking_aprovado":
          // ✅ CORRIGIDO: Validar se ranking_id existe e é válido
          if (notificacao.data?.ranking_id && typeof notificacao.data.ranking_id === 'string') {
            router.push(`/rankings/${notificacao.data.ranking_id}` as any);
          } else {
            // Fallback: ir para lista de rankings
            router.push("/rankings" as any);
          }
          break;
        
        case "level_up":
          // Ir para o perfil
          router.push("/(tabs)/menu" as any);
          break;
        
        case "elo_atualizado":
          // Ir para o perfil (mostra ELO)
          router.push("/(tabs)/profile" as any);
          break;
        
        case "convite_aula":
          // ✅ CORRIGIDO: Validar se convite_id existe
          if (notificacao.data?.convite_id && typeof notificacao.data.convite_id === 'string') {
            router.push(`/convite/${notificacao.data.convite_id}` as any);
          } else {
            // Fallback: ir para feed de partidas
            router.push("/feed-partidas" as any);
          }
          break;
        
        case "promocao":
          // ✅ CORRIGIDO: Validar se empresa_id existe
          if (notificacao.data?.empresa_id && typeof notificacao.data.empresa_id === 'string') {
            router.push(`/empresa/${notificacao.data.empresa_id}` as any);
          } else {
            // Fallback: ir para lista de lojas
            router.push("/lojas" as any);
          }
          break;
        
        case "reserva_nova":
        case "reserva_confirmada":
        case "reserva_cancelada":
          // Ir para eventos
          router.push("/(tabs)/eventos" as any);
          break;
        
        default:
          // Para outros tipos, apenas marcar como lida (sem navegação)
          console.log('⚠️ Tipo de notificação desconhecido:', notificacao.tipo);
          break;
      }
    } catch (error) {
      // ✅ NOVO: Capturar erros de navegação e mostrar mensagem amigável
      console.error('❌ Erro ao navegar:', error);
      Alert.alert(
        'Erro',
        'Não foi possível abrir esta notificação. Tente novamente mais tarde.',
        [{ text: 'OK' }]
      );
    }
  }

  function getIconName(tipo: string): any {
    switch (tipo) {
      case "promocao":
        return "gift";
      case "convite_aula":
        return "school";
      case "aula_confirmada":
        return "checkmark-circle";
      case "aula_cancelada":
        return "close-circle";
      case "partida_ranking":
      case "partida_pendente":
        return "tennisball";
      case "partida_torneio":
        return "medal";
      case "partida_confirmada":
        return "checkmark-done-circle";
      case "partida_contestada":
        return "alert-circle";
      case "ranking_aprovado":
        return "podium";
      case "level_up":
        return "trophy";
      case "elo_atualizado":
        return "trending-up";
      case "reserva_nova":
        return "calendar";
      case "reserva_confirmada":
        return "checkmark-circle";
      case "reserva_cancelada":
        return "close-circle";
      default:
        return "notifications";
    }
  }

  function getIconColor(tipo: string): string {
    switch (tipo) {
      case "promocao":
        return "#F59E0B";
      case "convite_aula":
        return "#6D4AFF";
      case "aula_confirmada":
        return "#10B981";
      case "aula_cancelada":
        return "#EF4444";
      case "partida_ranking":
      case "partida_pendente":
        return "#6D4AFF";
      case "partida_torneio":
        return "#0b7c98ff";
      case "partida_confirmada":
        return "#10B981";
      case "partida_contestada":
        return "#F59E0B";
      case "ranking_aprovado":
        return "#6D4AFF";
      case "level_up":
        return "#F59E0B";
      case "elo_atualizado":
        return "#8B5CF6";
      case "reserva_nova":
        return "#3B82F6";
      case "reserva_confirmada":
        return "#10B981";
      case "reserva_cancelada":
        return "#EF4444";
      default:
        return "#9CA3AF";
    }
  }

  function formatarData(dataStr: string): string {
    const data = new Date(dataStr);
    const agora = new Date();
    const diff = agora.getTime() - data.getTime();
    const minutos = Math.floor(diff / 60000);
    const horas = Math.floor(diff / 3600000);
    const dias = Math.floor(diff / 86400000);

    if (minutos < 1) return "Agora";
    if (minutos < 60) return `${minutos}min atrás`;
    if (horas < 24) return `${horas}h atrás`;
    if (dias < 7) return `${dias}d atrás`;

    return data.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
    });
  }

  function renderNotificacao({ item }: { item: Notificacao }) {
    const isPromocao = item.tipo === "promocao";
    const temImagem = isPromocao && item.data?.imagem_url;

    return (
      <TouchableOpacity
        style={[styles.card, !item.lida && styles.cardUnread, item.lida && styles.cardRead]}
        onPress={() => handleNotificacaoPress(item)}
        activeOpacity={0.7}
      >
        {/* Imagem da Promoção (se houver) */}
        {temImagem && (
          <Image
            source={{ uri: item.data.imagem_url }}
            style={styles.promocaoImagem}
          />
        )}

        <View style={[styles.cardContent, item.lida && { backgroundColor: "#F9FAFB" }]}>
          <View style={styles.iconContainer}>
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: getIconColor(item.tipo) + "20" },
              ]}
            >
              <Ionicons
                name={getIconName(item.tipo)}
                size={24}
                color={getIconColor(item.tipo)}
              />
            </View>
          </View>

          <View style={styles.content}>
            <View style={styles.header}>
              <Text style={styles.titulo} numberOfLines={1}>
                {item.titulo}
              </Text>
              {!item.lida && <View style={styles.unreadDot} />}
            </View>

            <Text style={styles.mensagem} numberOfLines={temImagem ? 2 : 3}>
              {item.mensagem}
            </Text>

            {/* Informações Extras da Promoção */}
            {isPromocao && (
              <View style={styles.promocaoInfo}>
                {item.data?.empresa_nome && (
                  <View style={styles.promocaoTag}>
                    <Ionicons name="storefront" size={12} color="#6B7280" />
                    <Text style={styles.promocaoTagText}>
                      {item.data.empresa_nome}
                    </Text>
                  </View>
                )}
                {item.data?.validade && (
                  <View style={styles.promocaoTag}>
                    <Ionicons name="time" size={12} color="#6B7280" />
                    <Text style={styles.promocaoTagText}>
                      Válido até {new Date(item.data.validade).toLocaleDateString("pt-BR")}
                    </Text>
                  </View>
                )}
              </View>
            )}

            <Text style={styles.data}>{formatarData(item.created_at)}</Text>
          </View>

          <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
        </View>
      </TouchableOpacity>
    );
  }

  const naoLidas = notificacoes.filter((n) => !n.lida).length;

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

  return (
    <View style={styles.container}>
      <AppHeader title="Notificações" showBack />

      {naoLidas > 0 && (
        <View style={styles.actionBar}>
          <View style={styles.actionBarLeft}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{naoLidas}</Text>
            </View>
            <Text style={styles.actionBarText}>
              {naoLidas === 1 ? "nova notificação" : "novas notificações"}
            </Text>
          </View>
          <TouchableOpacity onPress={marcarTodasComoLidas}>
            <Text style={styles.actionBarButton}>Marcar todas como lidas</Text>
          </TouchableOpacity>
        </View>
      )}

      {notificacoes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconContainer}>
            <Ionicons name="notifications-off-outline" size={64} color="#D1D5DB" />
          </View>
          <Text style={styles.emptyTitle}>Nenhuma notificação</Text>
          <Text style={styles.emptyText}>
            Você não tem notificações no momento
          </Text>
        </View>
      ) : (
        <FlatList
          data={notificacoes}
          renderItem={renderNotificacao}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadNotificacoes();
              }}
              colors={["#6D4AFF"]}
            />
          }
        />
      )}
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

  // ACTION BAR
  actionBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  actionBarLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  badge: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    minWidth: 24,
    alignItems: "center",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
  },
  actionBarText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  actionBarButton: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6D4AFF",
  },

  // LIST
  list: {
    padding: 16,
  },

  // CARD
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    overflow: "hidden",
  },
  cardUnread: {
    borderLeftWidth: 4,
    borderLeftColor: "#6D4AFF",
    backgroundColor: "#FFF",
  },
  cardRead: {
    borderLeftWidth: 4,
    borderLeftColor: "#D1D5DB",
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#FFF",
  },

  // IMAGEM PROMOÇÃO
  promocaoImagem: {
    width: "100%",
    height: 180,
    backgroundColor: "#F3F4F6",
  },

  // ICON
  iconContainer: {
    marginRight: 12,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },

  // CONTENT
  content: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  titulo: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#6D4AFF",
    marginLeft: 8,
  },
  mensagem: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 8,
    lineHeight: 20,
  },

  // PROMOÇÃO INFO
  promocaoInfo: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  promocaoTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  promocaoTagText: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "500",
  },

  data: {
    fontSize: 12,
    color: "#9CA3AF",
  },

  // EMPTY
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  emptyIconContainer: {
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
  },
});