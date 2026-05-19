// app/empresa/academia/dashboard.tsx
import { Ionicons } from "@expo/vector-icons";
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
import { useAuth } from "../../../context/AuthContext";
import UpgradeModalAcademia from "../../../components/UpgradeModalAcademia";

interface Stats {
  quadras: number;
  reservasHoje: number;
  planosAtivos: number;
  torneios: number;
  visualizacoesPerfil: number;
}

interface AssinaturaInfo {
  plano: string;
  dataInicio: string | null;
  dataExpiracao: string | null;
  quadrasUsadas: number;
  quadrasLimite: number;
  torneiosUsados: number;
  torneiosLimite: number;
  promocoesUsadas: number;
  promocoesLimite: number;
}

const PLANO_BENEFICIOS = {
  free: [
    { icone: "megaphone-outline", texto: "2 envios de promoções por mês", incluso: true },
    { icone: "tennisball-outline", texto: "Sem cadastro de quadras", incluso: false },
    { icone: "trophy-outline", texto: "Sem criação de torneios", incluso: false },
    { icone: "podium-outline", texto: "Sem gestão de rankings", incluso: false },
    { icone: "layers-outline", texto: "Sem cadastro de planos", incluso: false },
    { icone: "star-outline", texto: "Sem destaque na lista de academias", incluso: false },
  ],
  premium: [
    { icone: "megaphone", texto: "10 envios de promoções por mês", incluso: true },
    { icone: "tennisball", texto: "Cadastro e gerenciamento de quadras", incluso: true },
    { icone: "trophy", texto: "Criação de torneios", incluso: true },
    { icone: "podium", texto: "Criação e gestão de rankings", incluso: true },
    { icone: "layers", texto: "Cadastrar planos de aulas", incluso: true },
    { icone: "star", texto: "Destaque na lista de academias", incluso: true },
  ],
};

export default function AcademiaaDashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [academyName, setAcademyName] = useState("Academia");
  const [plano, setPlano] = useState("free");
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [stats, setStats] = useState<Stats>({
    quadras: 0,
    reservasHoje: 0,
    planosAtivos: 0,
    torneios: 0,
    visualizacoesPerfil: 0,
  });
  const [assinatura, setAssinatura] = useState<AssinaturaInfo>({
    plano: "free",
    dataInicio: null,
    dataExpiracao: null,
    quadrasUsadas: 0,
    quadrasLimite: 2,
    torneiosUsados: 0,
    torneiosLimite: 0,
    promocoesUsadas: 0,
    promocoesLimite: 2,
  });
  const [notificacoesNaoLidas, setNotificacoesNaoLidas] = useState(0);

  useEffect(() => {
    carregarStats();
    carregarNotificacoes();
    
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

      const { data: profile } = await supabase
        .from("profiles")
        .select("name, plan_type, plano_expira_em, created_at")
        .eq("id", user.id)
        .single();

      if (profile) {
        setAcademyName(profile.name || "Academia");
        setPlano(profile.plan_type || "free");
      }

      const inicioMes = new Date();
      inicioMes.setDate(1);
      inicioMes.setHours(0, 0, 0, 0);

      const [quadras, reservas, planos, torneios, visualizacoes, promocoes] = await Promise.all([
        supabase.from("quadras").select("id", { count: "exact" }).eq("academia_id", user.id),
        supabase
          .from("reservas")
          .select("id", { count: "exact" })
          .eq("empresa_id", user.id)
          .eq("data", new Date().toISOString().split("T")[0]),
        supabase.from("planos").select("id", { count: "exact" }).eq("empresa_id", user.id),
        supabase.from("torneios").select("id", { count: "exact" }).eq("empresa_id", user.id),
        supabase
          .from("perfil_visualizacoes")
          .select("id", { count: "exact", head: true })
          .eq("perfil_id", user.id)
          .gte("visualizado_em", inicioMes.toISOString()),
        supabase
          .from("promocoes")
          .select("id", { count: "exact", head: true })
          .eq("empresa_id", user.id)
          .eq("tipo_empresa", "academia")
          .gte("created_at", inicioMes.toISOString()),
      ]);

      const isPremiumCheck = profile?.plan_type === "premium";
      const totalPromocoes = promocoes.count || 0;

      setStats({
        quadras: quadras.count || 0,
        reservasHoje: reservas.count || 0,
        planosAtivos: planos.count || 0,
        torneios: torneios.count || 0,
        visualizacoesPerfil: visualizacoes.count || 0,
      });

      setAssinatura({
        plano: profile?.plan_type || "free",
        dataInicio: profile?.created_at || null,
        dataExpiracao: profile?.plano_expira_em || null,
        quadrasUsadas: quadras.count || 0,
        quadrasLimite: isPremiumCheck ? 999 : 0,
        torneiosUsados: torneios.count || 0,
        torneiosLimite: isPremiumCheck ? 999 : 0,
        promocoesUsadas: totalPromocoes,
        promocoesLimite: isPremiumCheck ? 10 : 2,
      });
    } catch (error) {
      console.error("Erro ao carregar stats:", error);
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
      console.error("Erro ao carregar notificações:", error);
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
      id: "quadras",
      titulo: "Minhas Quadras",
      icone: "tennisball",
      rota: "/empresa/academia/minhas-quadras",
    },
    {
      id: "planos",
      titulo: "Planos",
      icone: "layers",
      rota: "/empresa/academia/planos",
    },
    {
      id: "torneios",
      titulo: "Torneios",
      icone: "trophy",
      rota: "/empresa/academia/torneios",
    },
    {
      id: "rankings",
      titulo: "Rankings",
      icone: "podium",
      rota: "/empresa/academia/rankings",
    },
    {
      id: "ler-qr",
      titulo: "Ler QR Code",
      icone: "qr-code",
      rota: "/empresa/academia/ler-qr",
      premiumOnly: true,
    },
    {
      id: "enviar-alerta",
      titulo: "Enviar Alerta",
      icone: "megaphone",
      rota: "/empresa/academia/enviar-alerta",
    },
    {
      id: "comprar-pacotes",
      titulo: "Comprar Pacotes",
      icone: "wallet",
      rota: "/empresa/academia/comprar-pacotes",
    },
    {
      id: "perfil",
      titulo: "Perfil",
      icone: "person",
      rota: "/empresa/academia/perfil",
    },
  ];

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader 
          title="Dashboard" 
          subtitle="Gestão"
          showNotifications={true}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  const isPremium = plano === "premium";
  const beneficios = isPremium ? PLANO_BENEFICIOS.premium : PLANO_BENEFICIOS.free;

  return (
    <View style={styles.container}>
      <AppHeader 
        title="Dashboard" 
        subtitle="Gestão"
        showNotifications={true}
      />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Academia Card */}
        <View style={styles.academiaCardContainer}>
          <View style={styles.academiaCard}>
            <View style={styles.academiaLeft}>
              <View style={styles.greetingRow}>
                <Text style={styles.academiaGreeting}>Olá, {academyName}</Text>
                <TouchableOpacity 
                  style={styles.logoutBtn}
                  onPress={handleLogout}
                >
                  <Ionicons name="log-out" size={28} color="#FFF" />
                </TouchableOpacity>
              </View>
              <Text style={styles.academiaCategory}>Academia</Text>
            </View>
          </View>
        </View>

        {/* Card de Assinatura */}
        <View style={styles.sectionPad}>
          <View style={[styles.assinaturaCard, isPremium ? styles.assinaturaPremium : styles.assinaturaFree]}>
            <View style={styles.assinaturaHeader}>
              <View>
                <Text style={styles.assinaturaTitulo}>{isPremium ? "Premium" : "Free"}</Text>
                <Text style={styles.assinaturaSubtitulo}>
                  {isPremium ? "Desbloqueie todo o potencial" : "Comece sua jornada"}
                </Text>
              </View>
            </View>

            {/* Data de Expiração (se Premium) */}
            {isPremium && assinatura.dataExpiracao && (
              <View style={styles.assinaturaData}>
                <Text style={styles.assinaturaDataLabel}>Expira em:</Text>
                <Text style={styles.assinaturaDataValor}>
                  {new Date(assinatura.dataExpiracao).toLocaleDateString("pt-BR")}
                </Text>
              </View>
            )}

            {/* Limites */}
            <View style={styles.assinaturaLimites}>
              <View style={styles.limiteItem}>
                <View style={styles.limiteIconRow}>
                  <Ionicons
                    name="megaphone"
                    size={18}
                    color={isPremium ? "#6D4AFF" : "#9CA3AF"}
                  />
                  <Text style={styles.limiteLabel}>Promoções/Alertas</Text>
                </View>
                <Text style={styles.limiteValor}>
                  {assinatura.promocoesUsadas}/{assinatura.promocoesLimite}
                </Text>
              </View>

              <View style={styles.limiteBar}>
                <View
                  style={[
                    styles.limiteBarFill,
                    {
                      width: `${(assinatura.promocoesUsadas / assinatura.promocoesLimite) * 100}%`,
                      backgroundColor: isPremium ? "#6D4AFF" : "#E5E7EB",
                    },
                  ]}
                />
              </View>

              {assinatura.promocoesUsadas >= assinatura.promocoesLimite && (
                <Text style={styles.limiteEsgotadoMsg}>Limite atingido</Text>
              )}
            </View>

            {/* Benefícios */}
            <View style={styles.beneficiosList}>
              {beneficios.map((beneficio, index) => (
                <View key={index} style={styles.beneficioItem}>
                  <View
                    style={[
                      styles.beneficioIcone,
                      beneficio.incluso ? styles.beneficioIconeAtivo : styles.beneficioIconeInativo,
                    ]}
                  >
                    <Ionicons
                      name={beneficio.icone as any}
                      size={16}
                      color={beneficio.incluso ? "#10B981" : "#D1D5DB"}
                    />
                  </View>
                  <Text
                    style={[
                      styles.beneficioTexto,
                      !beneficio.incluso && styles.beneficioTextoInativo,
                    ]}
                  >
                    {beneficio.texto}
                  </Text>
                </View>
              ))}
            </View>

            {!isPremium && (
              <TouchableOpacity
                style={styles.btnUpgrade}
                onPress={() => setShowUpgradeModal(true)}
              >
                <Ionicons name="rocket" size={20} color="#FFF" />
                <Text style={styles.btnUpgradeText}>Fazer Upgrade para Premium</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* 3 Estatísticas Rápidas */}
        <View style={styles.quickStatsContainer}>
          <View style={styles.quickStatCard}>
            <Ionicons name="tennisball" size={28} color="#6D4AFF" />
            <Text style={styles.quickStatValue}>{stats.quadras}</Text>
            <Text style={styles.quickStatLabel}>Quadras</Text>
          </View>

          <View style={[styles.quickStatCard, styles.quickStatCardCenter]}>
            <Ionicons name="eye" size={28} color="#FFF" />
            <Text style={[styles.quickStatValue, { color: "#FFF" }]}>{stats.visualizacoesPerfil}</Text>
            <Text style={[styles.quickStatLabel, { color: "rgba(255,255,255,0.8)" }]}>Visualizações</Text>
          </View>

          <View style={styles.quickStatCard}>
            <Ionicons name="calendar" size={28} color="#6D4AFF" />
            <Text style={styles.quickStatValue}>{stats.reservasHoje}</Text>
            <Text style={styles.quickStatLabel}>Reservas hoje</Text>
          </View>
        </View>

        {/* Gerenciamento */}
        <View style={styles.menuSection}>
          <Text style={styles.menuTitle}>Gerenciamento</Text>
          <View style={styles.menuGrid}>
            {menuItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.menuCard}
                onPress={() => router.push(item.rota as any)}
                activeOpacity={0.7}
              >
                <Ionicons 
                  name={item.icone as any} 
                  size={32} 
                  color="#6D4AFF" 
                />
                <Text style={styles.menuCardTitle}>{item.titulo}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      <UpgradeModalAcademia
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
      />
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
  scrollView: {
    flex: 1,
  },
  sectionPad: { paddingHorizontal: 16, paddingVertical: 12 },

  academiaCardContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  academiaCard: {
    backgroundColor: "#6D4AFF",
    borderRadius: 20,
    padding: 20,
    minHeight: 100,
  },
  academiaLeft: {
    flex: 1,
  },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: -6,
  },
  academiaGreeting: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
    flex: 1,
  },
  academiaCategory: {
    fontSize: 14,
    color: "#ffffffde",
    marginTop: 4,
  },
  logoutBtn: {
    marginLeft: "auto",
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },

  // ASSINATURA CARD
  assinaturaCard: {
    borderRadius: 16,
    paddingVertical: 24,
    paddingHorizontal: 14,
    gap: 12,
    borderWidth: 2,
  },
  assinaturaPremium: {
    backgroundColor: "#FFF",
    borderColor: "#6D4AFF",
  },
  assinaturaFree: {
    backgroundColor: "#FFF",
    borderColor: "#E5E7EB",
  },
  assinaturaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  assinaturaTitulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  assinaturaSubtitulo: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  assinaturaData: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  assinaturaDataLabel: {
    fontSize: 13,
    color: "#6B7280",
  },
  assinaturaDataValor: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
  },
  assinaturaLimites: {
    gap: 12,
  },
  limiteItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  limiteIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  limiteLabel: {
    fontSize: 13,
    color: "#374151",
  },
  limiteValor: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
  },
  limiteBar: {
    height: 6,
    backgroundColor: "#E5E7EB",
    borderRadius: 3,
    overflow: "hidden",
  },
  limiteBarFill: {
    height: "100%",
    borderRadius: 3,
  },
  limiteEsgotadoMsg: {
    fontSize: 11,
    color: "#EF4444",
  },

  // BENEFÍCIOS
  beneficiosList: {
    gap: 12,
  },
  beneficioItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  beneficioIcone: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  beneficioIconeAtivo: {
    backgroundColor: "#D1FAE5",
  },
  beneficioIconeInativo: {
    backgroundColor: "#F3F4F6",
  },
  beneficioTexto: {
    fontSize: 13,
    color: "#374151",
    flex: 1,
  },
  beneficioTextoInativo: {
    color: "#9CA3AF",
  },

  quickStatsContainer: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  quickStatCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  quickStatCardCenter: { backgroundColor: "#6D4AFF", borderColor: "#6D4AFF" },
  quickStatValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  quickStatLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    textAlign: "center",
  },

  menuSection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 32,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  menuGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  menuCard: {
    width: "48%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    gap: 10,
  },
  menuCardTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6D4AFF",
    textAlign: "center",
  },

  btnUpgrade: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 12,
  },
  btnUpgradeText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
