// app/empresa/servico/dashboard.tsx - PREMIUM GLASS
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
import { supabase } from "../../../lib/supabase";
import { WelcomeEmpresaModal } from "../../../components/WelcomeEmpresaModal";
import { useAuth } from "../../../context/AuthContext";

interface Stats {
  visualizacoes: number;
  cliques_whatsapp: number;
  avaliacao_media: number;
  total_avaliacoes: number;
}

export default function ServicoDashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [servicoName, setServicoName] = useState("Profissional");
  const [userId, setUserId] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({
    visualizacoes: 0,
    cliques_whatsapp: 0,
    avaliacao_media: 0,
    total_avaliacoes: 0,
  });
  const [notificacoesNaoLidas, setNotificacoesNaoLidas] = useState(0);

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
      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      setUserId(user.id);

      // Carregar nome e dados do serviço
      const { data: profile } = await supabase
        .from("profiles")
        .select("name, avaliacao_media, total_avaliacoes")
        .eq("id", user.id)
        .single();

      if (profile) {
        setServicoName(profile.name || "Profissional");
        setStats({
          visualizacoes: 0, // Implementar depois
          cliques_whatsapp: 0, // Implementar depois
          avaliacao_media: profile.avaliacao_media || 0,
          total_avaliacoes: profile.total_avaliacoes || 0,
        });
      }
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
      id: "perfil",
      titulo: "Editar Perfil",
      subtitulo: "Atualize suas informações",
      icone: "create-outline",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/servico/perfil",
    },
    {
      id: "qrcode",
      titulo: "Ler QR Code",
      subtitulo: "Compartilhe seu perfil",
      icone: "qr-code-outline",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/ler-qr",
    },
    {
      id: "enviar-alertas",
      titulo: "Enviar Alertas",
      subtitulo: "Notifique seus clientes",
      icone: "send-outline",
      gradient: ["#10b981", "#059669"],
      rota: "/empresa/servico/enviar-alertas",
    },
    {
      id: "comprar-alertas",
      titulo: "Comprar Alertas",
      subtitulo: "Adquira créditos de notificações",
      icone: "cart-outline",
      gradient: ["#f59e0b", "#d97706"],
      rota: "/empresa/servico/comprar-pacotes",
    },
  ];

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#667eea" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header com gradiente e curva */}
      <LinearGradient 
        colors={["#2a0a65ff", "#6338beff"]} 
        style={styles.headerGradient}
      >
        <View style={styles.headerTop}>
          <View style={{ flex: 1 }} />
          <View style={styles.headerActions}>
            <TouchableOpacity 
              style={styles.iconButton}
              onPress={() => router.push("/notificacoes" as any)}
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
          <Text style={styles.servicoName}>{servicoName}</Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Stats Cards - Sobrepostos ao header */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            {/* Card 1 - Visualizações */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="eye-outline" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.visualizacoes}</Text>
                  <Text style={styles.statLabel}>Visualizações</Text>
                </View>
              </LinearGradient>
            </View>

            {/* Card 2 - Cliques WhatsApp */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="logo-whatsapp" size={24} color="#25D366" />
                  <Text style={styles.statValue}>{stats.cliques_whatsapp}</Text>
                  <Text style={styles.statLabel}>Cliques WhatsApp</Text>
                </View>
              </LinearGradient>
            </View>
          </View>

          <View style={styles.statsRow}>
            {/* Card 3 - Avaliação */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="star-outline" size={24} color="#FFB800" />
                  <Text style={styles.statValue}>
                    {stats.avaliacao_media > 0 ? stats.avaliacao_media.toFixed(1) : "-"}
                  </Text>
                  <Text style={styles.statLabel}>Avaliação</Text>
                </View>
              </LinearGradient>
            </View>

            {/* Card 4 - Total Avaliações */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="chatbubbles-outline" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.total_avaliacoes}</Text>
                  <Text style={styles.statLabel}>Avaliações</Text>
                </View>
              </LinearGradient>
            </View>
          </View>
        </View>

        {/* Menu Items */}
        <View style={styles.menuContainer}>
          <Text style={styles.sectionTitle}>Menu</Text>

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
                    <Ionicons name={item.icone as any} size={28} color="#667eea" />
                  </View>
                  <View style={styles.menuTextContainer}>
                    <Text style={styles.menuTitle}>{item.titulo}</Text>
                    <Text style={styles.menuSubtitle}>{item.subtitulo}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={22} color="#9CA3AF" />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </View>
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
  headerGradient: {
    paddingTop: 60,
    paddingBottom: 50,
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
    gap: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  notificationBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    backgroundColor: "#EF4444",
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 5,
  },
  notificationText: {
    color: "#FFF",
    fontSize: 11,
    fontWeight: "700",
  },
  headerContent: {
    marginTop: 10,
  },
  greeting: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.8)",
    marginBottom: 4,
  },
  servicoName: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFF",
  },
  scrollView: {
    flex: 1,
  },
  statsContainer: {
    paddingHorizontal: 20,
    marginTop: 10, // Sobrepõe ao header
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
  },
  statBorder: {
    borderRadius: 16,
    padding: 2,
  },
  statContent: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 4,
  },
  menuContainer: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  menuCard: {
    borderRadius: 16,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  menuGradient: {
    padding: 2,
  },
  menuContent: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  menuIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  menuSubtitle: {
    fontSize: 13,
    color: "#6B7280",
  },
});
