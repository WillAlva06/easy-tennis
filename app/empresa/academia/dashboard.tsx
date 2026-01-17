// app/empresa/academia/dashboard.tsx - PREMIUM GLASS FINAL
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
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
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";
import { useTrial } from "../../../hooks/useTrial";

interface Stats {
  quadras: number;
  reservasHoje: number;
  planosAtivos: number;
  torneios: number;
}

export default function DashboardPremiumGlass() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [academyName, setAcademyName] = useState("Academia");
  const [userId, setUserId] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({
    quadras: 0,
    reservasHoje: 0,
    planosAtivos: 0,
    torneios: 0,
  });
  const [notificacoesNaoLidas, setNotificacoesNaoLidas] = useState(0);
  const { trialStatus } = useTrial(userId || "");

  useEffect(() => {
    carregarStats();
    carregarNotificacoes();
    
    // Atualizar notificações a cada 30 segundos
    const interval = setInterval(carregarNotificacoes, 30000);
    return () => clearInterval(interval);
  }, []);

  async function carregarStats() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      setUserId(user.id);

      // Carregar nome da academia
      const { data: profile } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", user.id)
        .single();

      if (profile) {
        setAcademyName(profile.name || "Academia");
      }

      // Carregar estatísticas
      const [quadras, reservas, planos, torneios] = await Promise.all([
        supabase.from("quadras").select("id", { count: "exact" }).eq("empresa_id", user.id),
        supabase
          .from("reservas")
          .select("id", { count: "exact" })
          .eq("empresa_id", user.id)
          .eq("data", new Date().toISOString().split("T")[0]),
        supabase.from("planos").select("id", { count: "exact" }).eq("empresa_id", user.id),
        supabase.from("torneios").select("id", { count: "exact" }).eq("empresa_id", user.id),
      ]);

      setStats({
        quadras: quadras.count || 0,
        reservasHoje: reservas.count || 0,
        planosAtivos: planos.count || 0,
        torneios: torneios.count || 0,
      });
    } catch (error) {
    } finally {
      setLoading(false);
    }
  }

  async function carregarNotificacoes() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { count, error } = await supabase
        .from("notificacoes")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("lida", false);

      if (error) throw error;

      setNotificacoesNaoLidas(count || 0);
    } catch (error) {
    }
  }

  async function handleLogout() {
    Alert.alert("Sair", "Deseja realmente sair da sua conta?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Sair",
        style: "destructive",
        onPress: async () => {
          await supabase.auth.signOut();
          router.replace("/empresa/login");
        },
      },
    ]);
  }

  const menuItems = [
    {
      id: "ler-qr",
      titulo: "🎫 Ler QR Code",
      subtitulo: "Validar reservas e dar XP",
      icone: "qr-code",
      gradient: ["#6D4AFF", "#5A3DD9"],
      rota: "/empresa/ler-qr",
    },
    {
      id: "enviar-alerta",
      titulo: "📣 Enviar Alerta",
      subtitulo: "Torneios, rankings e promoções",
      icone: "megaphone",
      gradient: ["#F59E0B", "#D97706"],
      rota: "/empresa/academia/enviar-alerta",
    },
    {
      id: "quadras",
      titulo: "Minhas Quadras",
      subtitulo: "Gestão completa",
      icone: "tennisball",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/academia/minhas-quadras",
    },
    {
      id: "planos",
      titulo: "Planos e Valores",
      subtitulo: "Configure preços",
      icone: "pricetag",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/academia/planos",
    },
    {
      id: "torneios",
      titulo: "Torneios",
      subtitulo: "Crie e gerencie",
      icone: "trophy",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/academia/torneios",
    },
    {
      id: "rankings",
      titulo: "Rankings",
      subtitulo: "Sistema de pontos",
      icone: "podium",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/academia/rankings",
    },
    {
      id: "perfil",
      titulo: "Editar Perfil",
      subtitulo: "Fotos e redes sociais",
      icone: "create",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/academia/perfil",
    },
  ];

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Dashboard" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#667eea" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header com gradiente sutil */}
      <LinearGradient colors={["#2a0a65ff", "#6338beff"]} style={styles.headerGradient}>
        <View style={styles.headerTop}>
          <View style={{ flex: 1 }} />
          <View style={styles.headerActions}>
            <TouchableOpacity 
              style={styles.iconButton}
              onPress={() => router.push("/empresa/academia/notificacoes")}
            >
              <Ionicons name="notifications-outline" size={22} color="#FFF" />
              {notificacoesNaoLidas > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationText}>
                    {notificacoesNaoLidas > 99 ? "99+" : notificacoesNaoLidas}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={22} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.headerContent}>
          <Text style={styles.greeting}>Olá,</Text>
          <Text style={styles.academyName}>{academyName}</Text>
        </View>

        {/* Trial Badge */}
        {trialStatus.isInTrial && (
          <View style={styles.trialBadge}>
            <Ionicons name="time-outline" size={14} color="#FFF" />
            <Text style={styles.trialText}>
              {trialStatus.daysRemaining} dias de trial restantes
            </Text>
          </View>
        )}
      </LinearGradient>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            {/* Card 1 - Quadras */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="tennisball" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.quadras}</Text>
                  <Text style={styles.statLabel}>Quadras</Text>
                </View>
              </LinearGradient>
            </View>

            {/* Card 2 - Reservas */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="calendar" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.reservasHoje}</Text>
                  <Text style={styles.statLabel}>Hoje</Text>
                </View>
              </LinearGradient>
            </View>
          </View>

          <View style={styles.statsRow}>
            {/* Card 3 - Torneios */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="trophy" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.torneios}</Text>
                  <Text style={styles.statLabel}>Torneios</Text>
                </View>
              </LinearGradient>
            </View>

            {/* Card 4 - Planos */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="pricetag" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.planosAtivos}</Text>
                  <Text style={styles.statLabel}>Planos</Text>
                </View>
              </LinearGradient>
            </View>
          </View>
        </View>

        {/* Menu Items */}
        <View style={styles.menuContainer}>
          <Text style={styles.sectionTitle}>Gerenciar Academia</Text>

          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.menuCard, { marginTop: index === 0 ? 0 : 13 }]}
              onPress={() => router.push(item.rota as any)}
              activeOpacity={0.7}
            >
              <LinearGradient
                colors={[item.gradient[0], item.gradient[1], "transparent"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.menuGradient}
              >
                <View style={styles.menuContent}>
                  <View style={styles.menuIconContainer}>
                    <LinearGradient colors={[item.gradient[0], item.gradient[1]]} style={styles.menuIconGradient}>
                      <Ionicons name={item.icone as any} size={28} color="#FFF" />
                    </LinearGradient>
                  </View>

                  <View style={styles.menuTextContainer}>
                    <Text style={styles.menuTitle}>{item.titulo}</Text>
                    <Text style={styles.menuSubtitle}>{item.subtitulo}</Text>
                  </View>

                  <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FE",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  headerGradient: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  headerActions: {
    flexDirection: "row",
    gap: 10,
  },
  iconButton: {
    width: 40,
    height: 40,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  notificationBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    backgroundColor: "#FF4757",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  notificationText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#FFF",
  },
  headerContent: {
    marginBottom: 10,
  },
  greeting: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.9)",
    marginBottom: 4,
  },
  academyName: {
    fontSize: 28,
    fontWeight: "800",
    color: "#FFF",
  },
  trialBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    alignSelf: "flex-start",
  },
  trialText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  scrollView: {
    flex: 1,
  },
  statsContainer: {
    paddingHorizontal: 20,
    marginTop: 10,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
  },
  statBorder: {
    padding: 2,
    borderRadius: 16,
  },
  statContent: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 8,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: "#6B7280",
  },
  menuContainer: {
    paddingHorizontal: 20,
    marginTop: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  menuCard: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#FFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  menuGradient: {
    padding: 2,
  },
  menuContent: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 18,
    padding: 16,
  },
  menuIconContainer: {
    marginRight: 16,
  },
  menuIconGradient: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  menuSubtitle: {
    fontSize: 13,
    color: "#6B7280",
  },
});
