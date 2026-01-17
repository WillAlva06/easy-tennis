// app/empresa/professor/dashboard.tsx - PREMIUM GLASS FINAL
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

interface Stats {
  convitesAtivos: number;
  clinicasAbertas: number;
  alunosAtivos: number;
  avaliacaoMedia: number;
}

export default function ProfessorDashboardScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [professorName, setProfessorName] = useState("Professor");
  const [userId, setUserId] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({
    convitesAtivos: 0,
    clinicasAbertas: 0,
    alunosAtivos: 0,
    avaliacaoMedia: 0,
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

      // Carregar nome do professor
      const { data: profile } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", user.id)
        .single();

      if (profile) {
        setProfessorName(profile.name || "Professor");
      }

      // Carregar estatísticas reais
      await loadStats(user.id);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  }

  async function loadStats(professorId: string) {
    try {
      // Contar convites ativos (pendentes)
      const { count: convitesCount } = await supabase
        .from("convites")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", professorId)
        .eq("status", "pendente");

      // Contar clínicas abertas (futuras e com vagas)
      const { count: clinicasCount } = await supabase
        .from("clinicas")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", professorId)
        .gte("data_hora", new Date().toISOString())
        .gt("vagas_disponiveis", 0);

      // Contar alunos únicos que já tiveram aula
      const { data: alunosData } = await supabase
        .from("aulas")
        .select("aluno_id")
        .eq("professor_id", professorId)
        .eq("status", "concluida");

      const alunosUnicos = new Set(alunosData?.map((a) => a.aluno_id) || []);

      // Calcular avaliação média
      const { data: avaliacoesData } = await supabase
        .from("avaliacoes")
        .select("nota")
        .eq("avaliado_id", professorId)
        .eq("tipo_avaliado", "professor");

      const avaliacaoMedia =
        avaliacoesData && avaliacoesData.length > 0
          ? avaliacoesData.reduce((acc, curr) => acc + curr.nota, 0) /
            avaliacoesData.length
          : 0;

      setStats({
        convitesAtivos: convitesCount || 0,
        clinicasAbertas: clinicasCount || 0,
        alunosAtivos: alunosUnicos.size,
        avaliacaoMedia: Number(avaliacaoMedia.toFixed(1)),
      });
    } catch (err) {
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
      id: "convites",
      titulo: "Meus Convites",
      subtitulo: "Gerencie convites enviados",
      icone: "mail-outline",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/professor/convites",
    },
    {
      id: "clinicas",
      titulo: "Minhas Clínicas",
      subtitulo: "Gerencie clínicas e inscrições",
      icone: "people-outline",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/professor/clinicas",
    },
    {
      id: "qr",
      titulo: "Ler QR Code",
      subtitulo: "Escaneie QR do aluno para dar XP",
      icone: "qr-code-outline",
      gradient: ["#6D4AFF", "#5A3DD9"],
      rota: "/empresa/ler-qr",
    },
    {
      id: "comprar-pacotes",
      titulo: "💳 Comprar Pacotes",
      subtitulo: "Pacotes extras de alertas",
      icone: "card-outline",
      gradient: ["#10B981", "#059669"],
      rota: "/empresa/professor/comprar-pacotes",
    },
    {
      id: "perfil",
      titulo: "Editar Perfil",
      subtitulo: "Atualize suas informações",
      icone: "create-outline",
      gradient: ["#667eea", "#764ba2"],
      rota: "/empresa/professor/perfil",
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
          <Text style={styles.professorName}>{professorName}</Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Stats Cards - Sobrepostos ao header */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            {/* Card 1 - Convites */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="mail-outline" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.convitesAtivos}</Text>
                  <Text style={styles.statLabel}>Convites</Text>
                </View>
              </LinearGradient>
            </View>

            {/* Card 2 - Clínicas */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="people-outline" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.clinicasAbertas}</Text>
                  <Text style={styles.statLabel}>Clínicas</Text>
                </View>
              </LinearGradient>
            </View>
          </View>

          <View style={styles.statsRow}>
            {/* Card 3 - Alunos */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="person-outline" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.alunosAtivos}</Text>
                  <Text style={styles.statLabel}>Alunos</Text>
                </View>
              </LinearGradient>
            </View>

            {/* Card 4 - Avaliação */}
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="star-outline" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.avaliacaoMedia.toFixed(1)}</Text>
                  <Text style={styles.statLabel}>Avaliação</Text>
                </View>
              </LinearGradient>
            </View>
          </View>
        </View>

        {/* Menu Items */}
        <View style={styles.menuContainer}>
          <Text style={styles.sectionTitle}>Gerenciar Aulas</Text>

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
  professorName: {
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
    color: "#9CA3AF",
  },
});
