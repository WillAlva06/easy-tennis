// app/empresa/professor/dashboard.tsx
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
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../context/AuthContext";
import { ProfessorPlanService } from "../../../services/ProfessorPlanService";
import AppHeader from "../../../components/AppHeader";
import UpgradeModalProfessor from "../../../components/UpgradeModalProfessor";

interface Stats {
  alunosAtivos: number;
  avaliacaoMedia: number;
  saldoDisponivel: number;
  ganhosMes: number;
  proximasAulas: number;
  aulasConcluidasMes: number;
  visualizacoesPerfil: number;
  ganhoMedioAula: number;
  plan_type: string;
}

interface AssinaturaInfo {
  plano: string;
  dataInicio: string | null;
  dataExpiracao: string | null;
  convitesUsados: number;
  convitesLimite: number;
  clinicasUsadas: number;
  clinicasLimite: number;
  alunosLimite: number;
}

const PLANO_BENEFICIOS = {
  free: [
    { icone: "mail-outline", texto: "2 convites de aula por mês", incluso: true },
    { icone: "people-outline", texto: "Até 3 alunos cadastrados", incluso: true },
    { icone: "calendar-outline", texto: "Agenda (limitada aos 3 alunos)", incluso: true },
    { icone: "cash-outline", texto: "Comissão de 10% sobre alunos Premium", incluso: true },
    { icone: "fitness-outline", texto: "Criação de clínicas", incluso: false },
    { icone: "star-outline", texto: "Destaque na lista de professores", incluso: false },
  ],
  premium: [
    { icone: "mail", texto: "10 convites de aula por mês", incluso: true },
    { icone: "people", texto: "Alunos ilimitados", incluso: true },
    { icone: "calendar", texto: "Agenda e controle completo de aulas", incluso: true },
    { icone: "cash", texto: "Comissão de 20% sobre alunos Premium", incluso: true },
    { icone: "fitness", texto: "Até 2 clínicas por mês", incluso: true },
    { icone: "star", texto: "Destaque na lista de professores", incluso: true },
  ],
};

export default function ProfessorDashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [professorName, setProfessorName] = useState("Professor");
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [stats, setStats] = useState<Stats>({
    alunosAtivos: 0,
    avaliacaoMedia: 0,
    saldoDisponivel: 0,
    ganhosMes: 0,
    proximasAulas: 0,
    aulasConcluidasMes: 0,
    visualizacoesPerfil: 0,
    ganhoMedioAula: 0,
    plan_type: "free",
  });
  const [assinatura, setAssinatura] = useState<AssinaturaInfo>({
    plano: "free",
    dataInicio: null,
    dataExpiracao: null,
    convitesUsados: 0,
    convitesLimite: 2,
    clinicasUsadas: 0,
    clinicasLimite: 0,
    alunosLimite: 3,
  });

  useEffect(() => {
    if (user) {
      carregarDados();
    } else {
      setLoading(false);
    }
  }, [user]);

  async function carregarDados() {
    try {
      const userId = user!.id;

      const { data: profile } = await supabase
        .from("profiles")
        .select("name, plan_type, plano_expira_em, created_at")
        .eq("id", userId)
        .single();

      if (profile) {
        setProfessorName(profile.name || "Professor");
      }

      const { count: alunosCount } = await supabase
        .from("professor_alunos")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", userId);

      const { count: proximasAulasCount } = await supabase
        .from("aulas")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", userId)
        .eq("status", "agendada")
        .gte("data_hora", new Date().toISOString());

      const inicioMes = new Date();
      inicioMes.setDate(1);
      inicioMes.setHours(0, 0, 0, 0);

      const { count: aulasConcluidasMes } = await supabase
        .from("aulas")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", userId)
        .eq("concluida", true)
        .gte("data_hora", inicioMes.toISOString());

      const { data: avaliacoesData } = await supabase
        .from("avaliacoes")
        .select("nota")
        .eq("avaliado_id", userId)
        .eq("tipo_avaliado", "professor");

      const avaliacaoMedia =
        avaliacoesData && avaliacoesData.length > 0
          ? avaliacoesData.reduce((acc, curr) => acc + curr.nota, 0) / avaliacoesData.length
          : 0;

      const saldo = await ProfessorPlanService.getAvailableBalance(userId);
      const comissoesMes = await ProfessorPlanService.getCurrentMonthCommissions(userId);
      const ganhosMes = Array.isArray(comissoesMes)
        ? comissoesMes.reduce((acc: number, curr: any) => acc + (curr.valor_comissao || 0), 0)
        : 0;

      const aulasConcluidasNum = aulasConcluidasMes || 0;
      const ganhoMedioAula = aulasConcluidasNum > 0 ? ganhosMes / aulasConcluidasNum : 0;

      // ✅ CORRIGIDO: Contar visualizações de perfil
      let visualizacoesPerfil = 0;
      try {
        const { count: viewsCount } = await supabase
          .from("perfil_visualizacoes")
          .select("id", { count: "exact" })
          .eq("perfil_id", userId);
        visualizacoesPerfil = viewsCount || 0;
      } catch {
        visualizacoesPerfil = 0;
      }

      const planType = profile?.plan_type || "free";
      const isPremiumCheck = planType === "premium";

      setStats({
        alunosAtivos: alunosCount || 0,
        avaliacaoMedia: Number(avaliacaoMedia.toFixed(1)),
        saldoDisponivel: saldo,
        ganhosMes,
        proximasAulas: proximasAulasCount || 0,
        aulasConcluidasMes: aulasConcluidasNum,
        visualizacoesPerfil,
        ganhoMedioAula,
        plan_type: planType,
      });

      // ✅ CORREÇÃO 1: Contar convites criados este mês
      const { count: convitesUsadosCount } = await supabase
        .from("convites_aula")
        .select("id", { count: "exact" })
        .eq("professor_id", userId)
        .gte("created_at", inicioMes.toISOString());

      // ✅ CORREÇÃO 2: Contar clínicas criadas este mês
      const { count: clinicasUsadasCount } = await supabase
        .from("clinicas")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", userId)
        .gte("created_at", inicioMes.toISOString());

      setAssinatura({
        plano: planType,
        dataInicio: profile?.created_at || null,
        dataExpiracao: profile?.plano_expira_em || null,
        convitesUsados: convitesUsadosCount || 0,  // ✅ CORRIGIDO
        convitesLimite: isPremiumCheck ? 10 : 2,
        clinicasUsadas: clinicasUsadasCount || 0,  // ✅ CORRIGIDO
        clinicasLimite: isPremiumCheck ? 2 : 0,
        alunosLimite: isPremiumCheck ? 999 : 3,
      });
    } catch (error) {
      console.error("Erro ao carregar dados:", error);
    } finally {
      setLoading(false);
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

  function formatarMoeda(valor: number) {
    return `R$ ${valor.toFixed(2).replace(".", ",")}`;
  }

  const menuItems = [
    { id: "alunos", titulo: "Meus Alunos", icone: "people", rota: "/empresa/professor/alunos" },
    { id: "agenda", titulo: "Agenda", icone: "calendar", rota: "/empresa/professor/agenda" },
    { id: "planos", titulo: "Planos", icone: "layers", rota: "/empresa/professor/planos" },
    { id: "ganhos", titulo: "Ganhos", icone: "cash", rota: "/empresa/professor/ganhos" },
    { id: "convites", titulo: "Meus Convites", icone: "mail", rota: "/empresa/professor/convites" },
    { id: "clinicas", titulo: "Minhas Clínicas", icone: "fitness", rota: "/empresa/professor/clinicas" },
    { id: "comprar-pacotes", titulo: "Comprar Pacotes", icone: "wallet", rota: "/empresa/professor/comprar-pacotes" },
    { id: "perfil", titulo: "Perfil", icone: "person", rota: "/empresa/professor/perfil" },
  ];

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Dashboard" subtitle="Gestão" showNotifications={true} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  const isPremium = stats.plan_type === "premium";
  const beneficios = isPremium ? PLANO_BENEFICIOS.premium : PLANO_BENEFICIOS.free;

  return (
    <View style={styles.container}>
      <AppHeader title="Dashboard" subtitle="Gestão" showNotifications={true} />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>

        {/* Card do Professor */}
        <View style={styles.sectionPad}>
          <View style={styles.professorCard}>
            <View style={styles.greetingRow}>
              <Text style={styles.professorGreeting}>Olá, {professorName}</Text>
              <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                <Ionicons name="log-out" size={26} color="#FFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.professorCategory}>Professor de Tênis</Text>
          </View>
        </View>

        {/* Card de Saldo */}
        <View style={styles.sectionPad}>
          <View style={styles.saldoCard}>
            <View style={styles.saldoHeader}>
              <View>
                <Text style={styles.saldoLabel}>Saldo Disponível</Text>
                <Text style={styles.saldoValor}>{formatarMoeda(stats.saldoDisponivel)}</Text>
              </View>
              <Ionicons name="wallet" size={36} color="rgb(255, 255, 255)" />
            </View>
            <TouchableOpacity
              style={styles.sacarBtn}
              onPress={() => router.push("/empresa/professor/ganhos" as any)}
            >
              <Ionicons name="arrow-down" size={18} color="#FFF" />
              <Text style={styles.sacarBtnText}>Solicitar Saque</Text>
            </TouchableOpacity>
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
                    name="mail"
                    size={18}
                    color={isPremium ? "#6D4AFF" : "#9CA3AF"}
                  />
                  <Text style={styles.limiteLabel}>Convites</Text>
                </View>
                <Text style={styles.limiteValor}>
                  {assinatura.convitesUsados}/{assinatura.convitesLimite}
                </Text>
              </View>

              <View style={styles.limiteBar}>
                <View
                  style={[
                    styles.limiteBarFill,
                    {
                      width: `${(assinatura.convitesUsados / assinatura.convitesLimite) * 100}%`,
                      backgroundColor: isPremium ? "#6D4AFF" : "#E5E7EB",
                    },
                  ]}
                />
              </View>

              {assinatura.convitesUsados >= assinatura.convitesLimite && (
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

        {/* 3 Cards Rápidos */}
        <View style={styles.quickStatsContainer}>
          <View style={styles.quickStatCard}>
            <Ionicons name="people" size={28} color="#6D4AFF" />
            <Text style={styles.quickStatValue}>{stats.alunosAtivos}</Text>
            <Text style={styles.quickStatLabel}>Alunos</Text>
          </View>

          <View style={[styles.quickStatCard, styles.quickStatCardCenter]}>
            <Ionicons name="eye" size={28} color="#FFF" />
            <Text style={[styles.quickStatValue, { color: "#FFF" }]}>{stats.visualizacoesPerfil}</Text>
            <Text style={[styles.quickStatLabel, { color: "rgba(255,255,255,0.8)" }]}>Visualizações</Text>
          </View>

          <View style={styles.quickStatCard}>
            <Ionicons name="calendar" size={28} color="#6D4AFF" />
            <Text style={styles.quickStatValue}>{stats.proximasAulas}</Text>
            <Text style={styles.quickStatLabel}>Próximas</Text>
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
                <Ionicons name={item.icone as any} size={32} color="#6D4AFF" />
                <Text style={styles.menuCardTitle}>{item.titulo}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      <UpgradeModalProfessor
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  scrollView: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  sectionPad: { paddingHorizontal: 16, paddingVertical: 12 },

  professorCard: {
    backgroundColor: "#6D4AFF",
    borderRadius: 20,
    padding: 20,
    minHeight: 100,
    marginBottom: -2,
  },
  greetingRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: -6 },
  professorGreeting: { fontSize: 16, fontWeight: "700", color: "#FFF", flex: 1 },
  professorCategory: { fontSize: 14, color: "#ffffffde", marginTop: 4 },
  logoutBtn: { marginLeft: "auto", width: 44, height: 44, borderRadius: 10, justifyContent: "center", alignItems: "center" },

  saldoCard: {
    backgroundColor: "#6D4AFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 8,
  },
  saldoHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  saldoLabel: { fontSize: 12, color: "rgba(255,255,255,0.7)", fontWeight: "500" },
  saldoValor: { fontSize: 28, fontWeight: "700", color: "#FFF", marginTop: 4 },
  sacarBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  sacarBtnText: { fontSize: 14, fontWeight: "600", color: "#FFF", marginLeft: 8 },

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

  quickStatsContainer: { flexDirection: "row", paddingHorizontal: 16, paddingVertical: 8, gap: 10 },
  quickStatCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  quickStatCardCenter: { backgroundColor: "#6D4AFF", borderColor: "#6D4AFF" },
  quickStatValue: { fontSize: 18, fontWeight: "700", color: "#1F2937", marginTop: 8 },
  quickStatLabel: { fontSize: 12, color: "#6B7280", marginTop: 4, textAlign: "center" },

  menuSection: { paddingHorizontal: 16, paddingVertical: 12, paddingBottom: 32 },
  menuTitle: { fontSize: 16, fontWeight: "700", color: "#1F2937", marginBottom: 12 },
  menuGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  menuCard: {
    width: "48%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    paddingVertical: 24,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    gap: 10,
  },
  menuCardTitle: { fontSize: 12, fontWeight: "600", color: "#1F2937", textAlign: "center" },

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
