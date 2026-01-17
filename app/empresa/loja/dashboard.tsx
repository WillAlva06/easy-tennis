// app/empresa/loja/dashboard.tsx - PREMIUM GLASS STYLE
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import UpgradeModal from "@/components/UpgradeModalUniversal";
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
import { useTrial } from "../../../hooks/useTrial";

export default function LojaDashboardScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [storeName, setStoreName] = useState("Loja");
  const [stats, setStats] = useState({
    promocoesAtivas: 0,
    promocoesEnviadas: 0,
    qrCodesUsados: 0,
    clientesAtendidos: 0,
    avaliacaoMedia: 0,
    visualizacoes: 0,
  });

  const [planType, setPlanType] = useState<'free' | 'basico' | 'premium' | null>(null);
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const { trialStatus, loading: trialLoading } = useTrial(userId);

  useEffect(() => {
    initUser();
  }, []);

  async function initUser() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setUserId(user.id);
      loadData();
    }
  }

  async function loadData() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        Alert.alert("Erro", "Não foi possível carregar seu perfil. Faça login novamente.");
        await supabase.auth.signOut();
        router.replace("/empresa/login");
        return;
      }

      if (!profileData) {
        Alert.alert("Erro", "Perfil não encontrado. Faça login novamente.");
        await supabase.auth.signOut();
        router.replace("/empresa/login");
        return;
      }

      setProfile(profileData);
      setUserId(user.id);
      setStoreName(profileData.name || "Loja");
      setPlanType(profileData.plan_type || null);

      // Carregar estatísticas reais
      const { data: promocoes } = await supabase
        .from("promocoes")
        .select("*")
        .eq("empresa_id", user.id)
        .eq("ativa", true);

      const inicioMes = new Date();
      inicioMes.setDate(1);
      inicioMes.setHours(0, 0, 0, 0);

      const { data: promocoesMes } = await supabase
        .from("promocoes")
        .select("*")
        .eq("empresa_id", user.id)
        .gte("created_at", inicioMes.toISOString());

      // Buscar QR Codes validados
      const { data: qrValidations } = await supabase
        .from("qr_validations")
        .select("*")
        .eq("empresa_id", user.id);

      // Buscar QR Codes validados este mês
      const { data: qrValidationsMes } = await supabase
        .from("qr_validations")
        .select("*")
        .eq("empresa_id", user.id)
        .gte("validated_at", inicioMes.toISOString());

      // Buscar avaliações
      const { data: avaliacoes } = await supabase
        .from("avaliacoes_lojas")
        .select("nota")
        .eq("loja_id", user.id);

      // Calcular média de avaliações
      let avaliacaoMedia = 0;
      if (avaliacoes && avaliacoes.length > 0) {
        const soma = avaliacoes.reduce((acc, av) => acc + av.nota, 0);
        avaliacaoMedia = soma / avaliacoes.length;
      }

      // Buscar visualizações do perfil (se existir tabela)
      const { data: visualizacoesData } = await supabase
        .from("perfil_visualizacoes")
        .select("*")
        .eq("loja_id", user.id);

      setStats({
        promocoesAtivas: promocoes?.length || 0,
        promocoesEnviadas: promocoesMes?.length || 0,
        qrCodesUsados: qrValidations?.length || 0,
        clientesAtendidos: qrValidationsMes?.length || 0,
        avaliacaoMedia: avaliacaoMedia,
        visualizacoes: visualizacoesData?.length || 0,
      });
    } catch (err) {
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    Alert.alert("Sair", "Tem certeza que deseja sair?", [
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

  function handleUpgrade(plan: 'basico' | 'premium') {
    setShowUpgradeModal(false);
    Alert.alert(
      "Upgrade",
      `Você escolheu o plano ${plan === 'basico' ? 'Básico' : 'Premium'}!\n\nEm breve você será redirecionado para o pagamento.`,
      [{ text: "OK" }]
    );
  }

  function handleActionPress(action: string, requiresPremium: boolean = false, requiresBasico: boolean = false) {
    if (requiresPremium && planType !== 'premium') {
      setShowUpgradeModal(true);
      return;
    }

    if (requiresBasico && planType === 'free') {
      setShowUpgradeModal(true);
      return;
    }

    // Verificar limite de promoções
    if (action === 'promocao') {
      if (planType === 'basico' && stats.promocoesEnviadas >= 2) {
        Alert.alert(
          "Limite Atingido",
          "Você atingiu o limite de 2 promoções por mês do plano Básico.\n\nFaça upgrade para Premium e envie até 20 promoções por mês!",
          [
            { text: "Cancelar", style: "cancel" },
            { text: "Fazer Upgrade", onPress: () => setShowUpgradeModal(true) },
          ]
        );
        return;
      }
      
      if (planType === 'premium' && stats.promocoesEnviadas >= 20) {
        Alert.alert(
          "Limite Atingido",
          "Você atingiu o limite de 20 promoções por mês do plano Premium.\n\nCompre pacotes extras para enviar mais promoções!",
          [
            { text: "Cancelar", style: "cancel" },
            { text: "Comprar Pacotes", onPress: () => router.push("/empresa/loja/comprar-pacotes") },
          ]
        );
        return;
      }
    }

    switch (action) {
      case 'promocao':
        router.push("/empresa/enviar-promocao");
        break;
      case 'qr':
        router.push("/empresa/ler-qr");
        break;
      case 'produtos':
        router.push("/empresa/loja/produtos-destaque");
        break;
      case 'perfil':
        router.push("/empresa/loja/editar-perfil");
        break;
      case 'estatisticas':
        router.push("/empresa/loja/estatisticas");
        break;
      case 'avaliacoes':
        router.push("/empresa/loja/avaliacoes");
        break;
      case 'pacotes':
        router.push("/empresa/loja/comprar-pacotes");
        break;
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  const limitePromocoes = planType === 'basico' ? 2 : (planType === 'premium' ? 20 : 0);

  return (
    <View style={styles.container}>
      {/* Header Premium Glass */}
      <LinearGradient colors={["#2a0a65ff", "#6338beff"]} style={styles.headerGradient}>
        <View style={styles.headerTop}>
          <View style={{ flex: 1 }} />
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.iconButton}>
              <Ionicons name="notifications-outline" size={22} color="#FFF" />
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationText}>3</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={22} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.headerContent}>
          <Text style={styles.greeting}>Olá,</Text>
          <Text style={styles.storeName}>{storeName}</Text>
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
        {/* Stats Cards com bordas em gradiente */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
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

            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="megaphone-outline" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.promocoesAtivas}</Text>
                  <Text style={styles.statLabel}>Promoções Ativas</Text>
                </View>
              </LinearGradient>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <LinearGradient
                colors={["#667eea", "#764ba2"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statBorder}
              >
                <View style={styles.statContent}>
                  <Ionicons name="qr-code-outline" size={24} color="#667eea" />
                  <Text style={styles.statValue}>{stats.qrCodesUsados}</Text>
                  <Text style={styles.statLabel}>QR Codes</Text>
                </View>
              </LinearGradient>
            </View>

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

        {/* Ações da Loja */}
        <View style={styles.menuContainer}>
          <Text style={styles.sectionTitle}>Gerenciar Loja</Text>

          {/* Enviar Promoções */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => handleActionPress('promocao', false, true)}
          >
            <LinearGradient
              colors={["#667eea", "#764ba2", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.menuGradient}
            >
              <View style={styles.menuContent}>
                <View style={styles.menuIconContainer}>
                  <LinearGradient colors={["#EC4899", "#DB2777"]} style={styles.menuIconGradient}>
                    <Ionicons name="megaphone-outline" size={28} color="#FFF" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <View style={styles.actionTitleRow}>
                    <Text style={styles.actionTitle}>Enviar Promoções</Text>
                    {planType === 'free' && (
                      <View style={styles.lockBadge}>
                        <Ionicons name="lock-closed" size={12} color="#FFF" />
                      </View>
                    )}
                  </View>
                  <Text style={styles.actionSubtitle}>
                    {planType === 'free' 
                      ? 'Plano Básico ou superior necessário' 
                      : `${stats.promocoesEnviadas}/${limitePromocoes} enviadas este mês`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Produtos em Destaque */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => handleActionPress('produtos', true)}
          >
            <LinearGradient
              colors={["#667eea", "#764ba2", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.menuGradient}
            >
              <View style={styles.menuContent}>
                <View style={styles.menuIconContainer}>
                  <LinearGradient colors={["#FFD700", "#FFA500"]} style={styles.menuIconGradient}>
                    <Ionicons name="star-outline" size={28} color="#FFF" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <View style={styles.actionTitleRow}>
                    <Text style={styles.actionTitle}>Produtos em Destaque</Text>
                    {planType !== 'premium' && (
                      <View style={styles.premiumBadge}>
                        <Ionicons name="diamond" size={12} color="#FFD700" />
                        <Text style={styles.premiumBadgeText}>Premium</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.actionSubtitle}>
                    {planType === 'premium' 
                      ? 'Destaque até 10 produtos' 
                      : 'Exclusivo para Premium'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Estatísticas Avançadas */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => handleActionPress('estatisticas', true)}
          >
            <LinearGradient
              colors={["#667eea", "#764ba2", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.menuGradient}
            >
              <View style={styles.menuContent}>
                <View style={styles.menuIconContainer}>
                  <LinearGradient colors={["#10B981", "#059669"]} style={styles.menuIconGradient}>
                    <Ionicons name="stats-chart-outline" size={28} color="#FFF" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <View style={styles.actionTitleRow}>
                    <Text style={styles.actionTitle}>Estatísticas Avançadas</Text>
                    {planType !== 'premium' && (
                      <View style={styles.premiumBadge}>
                        <Ionicons name="diamond" size={12} color="#FFD700" />
                        <Text style={styles.premiumBadgeText}>Premium</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.actionSubtitle}>
                    {planType === 'premium' 
                      ? 'Gráficos e relatórios detalhados' 
                      : 'Exclusivo para Premium'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Avaliações */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => handleActionPress('avaliacoes')}
          >
            <LinearGradient
              colors={["#667eea", "#764ba2", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.menuGradient}
            >
              <View style={styles.menuContent}>
                <View style={styles.menuIconContainer}>
                  <LinearGradient colors={["#3B82F6", "#2563EB"]} style={styles.menuIconGradient}>
                    <Ionicons name="chatbubbles-outline" size={28} color="#FFF" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <View style={styles.actionTitleRow}>
                    <Text style={styles.actionTitle}>Avaliações</Text>
                    {planType !== 'premium' && (
                      <View style={styles.lockBadge}>
                        <Ionicons name="lock-closed" size={12} color="#FFF" />
                        <Text style={styles.lockBadgeText}>Responder</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.actionSubtitle}>
                    {planType === 'premium' 
                      ? 'Ver e responder avaliações' 
                      : 'Upgrade para responder avaliações'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Comprar Pacotes de Promoções */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => handleActionPress('pacotes', false, true)}
          >
            <LinearGradient
              colors={["#667eea", "#764ba2", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.menuGradient}
            >
              <View style={styles.menuContent}>
                <View style={styles.menuIconContainer}>
                  <LinearGradient colors={["#F59E0B", "#D97706"]} style={styles.menuIconGradient}>
                    <Ionicons name="cart-outline" size={28} color="#FFF" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <View style={styles.actionTitleRow}>
                    <Text style={styles.actionTitle}>Comprar Pacotes</Text>
                    {planType !== 'premium' && (
                      <View style={styles.premiumBadge}>
                        <Ionicons name="diamond" size={12} color="#FFD700" />
                        <Text style={styles.premiumBadgeText}>Premium</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.actionSubtitle}>
                    {planType === 'premium' 
                      ? 'Compre mais promoções extras' 
                      : 'Exclusivo para Premium'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Ler QR Code */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => handleActionPress('qr')}
          >
            <LinearGradient
              colors={["#667eea", "#764ba2", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.menuGradient}
            >
              <View style={styles.menuContent}>
                <View style={styles.menuIconContainer}>
                  <LinearGradient colors={["#10B981", "#059669"]} style={styles.menuIconGradient}>
                    <Ionicons name="qr-code-outline" size={28} color="#FFF" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <Text style={styles.actionTitle}>Ler QR Code</Text>
                  <Text style={styles.actionSubtitle}>
                    Valide compras e dê XP aos clientes Premium
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Editar Perfil */}
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => handleActionPress('perfil')}
          >
            <LinearGradient
              colors={["#667eea", "#764ba2", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.menuGradient}
            >
              <View style={styles.menuContent}>
                <View style={styles.menuIconContainer}>
                  <LinearGradient colors={["#6B7280", "#4B5563"]} style={styles.menuIconGradient}>
                    <Ionicons name="settings-outline" size={28} color="#FFF" />
                  </LinearGradient>
                </View>
                <View style={styles.actionContent}>
                  <Text style={styles.actionTitle}>Editar Perfil</Text>
                  <Text style={styles.actionSubtitle}>
                    Atualize informações da loja
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#9CA3AF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Botão de Upgrade */}
          {planType !== 'premium' && (
            <TouchableOpacity
              style={styles.upgradeButton}
              onPress={() => setShowUpgradeModal(true)}
            >
              <LinearGradient colors={["#6D4AFF", "#5936CC"]} style={styles.upgradeButtonGradient}>
                <Ionicons name="diamond" size={24} color="#FFD700" />
                <Text style={styles.upgradeButtonText}>
                  {planType === 'basico' ? 'Fazer Upgrade para Premium' : 'Assinar Plano'}
                </Text>
                <Ionicons name="arrow-forward" size={20} color="#FFF" />
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        userType="loja"
      />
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
    backgroundColor: "#F8F9FE",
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
  storeName: {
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
  actionCard: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#FFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: 13,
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
  actionContent: {
    flex: 1,
  },
  actionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  actionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1F2937",
  },
  actionSubtitle: {
    fontSize: 13,
    color: "#6B7280",
  },
  lockBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#9CA3AF",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 4,
  },
  lockBadgeText: {
    fontSize: 10,
    color: "#FFF",
    fontWeight: "600",
  },
  premiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1F2937",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 4,
  },
  premiumBadgeText: {
    fontSize: 10,
    color: "#FFD700",
    fontWeight: "600",
  },
  upgradeButton: {
    marginTop: 20,
    marginBottom: 10,
  },
  upgradeButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 16,
    borderRadius: 12,
  },
  upgradeButtonText: {
    fontSize: 17,
    fontWeight: "700",
    color: "#FFF",
  },
});
