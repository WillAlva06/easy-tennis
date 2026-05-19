// app/empresa/loja/dashboard.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { useEffect, useState, useCallback } from "react";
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
import UpgradeModalLoja from "../../../components/UpgradeModalLoja";
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../context/AuthContext";

interface Stats {
  visualizacoes: number;
  qrCodesLidos: number;
  clientesMes: number;
  promocoesAtivas: number;
}

interface AssinaturaInfo {
  plano: string;
  dataInicio: string | null;
  dataExpiracao: string | null;
  promocoesUsadas: number;
  promocoesLimite: number;
}

const PLANO_BENEFICIOS = {
  free: [
    { icone: "megaphone-outline", texto: "3 promoções por mês", incluso: true },
    { icone: "storefront-outline", texto: "2 produtos em destaque", incluso: true },
    { icone: "star-outline", texto: "Destaque na lista de lojas", incluso: false },
  ],
  premium: [
    { icone: "megaphone", texto: "15 promoções por mês", incluso: true },
    { icone: "storefront", texto: "10 produtos em destaque", incluso: true },
    { icone: "star", texto: "Destaque na lista de lojas", incluso: true },
  ],
};

export default function LojaDashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [storeName, setStoreName] = useState("Loja");
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [stats, setStats] = useState<Stats>({
    visualizacoes: 0,
    qrCodesLidos: 0,
    clientesMes: 0,
    promocoesAtivas: 0,
  });
  const [assinatura, setAssinatura] = useState<AssinaturaInfo>({
    plano: "free",
    dataInicio: null,
    dataExpiracao: null,
    promocoesUsadas: 0,
    promocoesLimite: 3,
  });

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);

  async function loadData() {
    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        router.replace("/empresa/login");
        return;
      }

      const { data: profileData } = await supabase
        .from("profiles")
        .select("name, plan_type, created_at")
        .eq("id", authUser.id)
        .single();

      if (profileData) {
        setStoreName(profileData.name || "Loja");

        // Calcular data de expiração (1 ano após criação para Premium)
        const dataInicio = profileData.created_at;
        let dataExpiracao = null;
        if (profileData.plan_type === "premium" && dataInicio) {
          const expDate = new Date(dataInicio);
          expDate.setFullYear(expDate.getFullYear() + 1);
          dataExpiracao = expDate.toISOString();
        }

        // Carregar estatísticas reais
        const hoje = new Date();
        const inicioDoMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString();
        
        const [visualizacoes, qrCodesLidos, clientesMes, promocoesAtivas] = await Promise.all([
          supabase
            .from("perfil_visualizacoes")
            .select("id", { count: "exact" })
            .eq("perfil_id", authUser.id),
          supabase
            .from("qr_validacoes")
            .select("id", { count: "exact" })
            .eq("loja_id", authUser.id),
          supabase
            .from("qr_validacoes")
            .select("id", { count: "exact" })
            .eq("loja_id", authUser.id)
            .gte("validated_at", inicioDoMes),
          supabase
            .from("promocoes")
            .select("id", { count: "exact" })
            .eq("loja_id", authUser.id)
            .eq("ativa", true),
        ]);

        setStats({
          visualizacoes: visualizacoes.count || 0,
          qrCodesLidos: qrCodesLidos.count || 0,
          clientesMes: clientesMes.count || 0,
          promocoesAtivas: promocoesAtivas.count || 0,
        });

        setAssinatura({
          plano: profileData.plan_type || "free",
          dataInicio,
          dataExpiracao,
          promocoesUsadas: promocoesAtivas.count || 0,
          promocoesLimite: profileData.plan_type === "premium" ? 15 : 3,
        });
      }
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

  function handleMenuPress(item: any) {
    const isPremium = assinatura.plano === "premium";
    const isLocked = item.premiumOnly && !isPremium;

    if (isLocked) {
      setShowUpgradeModal(true);
      return;
    }

    if (item.rota) {
      router.push(item.rota as any);
    }
  }

  const menuItems = [
    { id: "promocoes", titulo: "Enviar Promoção", icone: "megaphone", rota: "/empresa/loja/enviar-promocao", premiumOnly: false },
    { id: "produtos", titulo: "Produtos Destaque", icone: "storefront", rota: "/empresa/loja/produtos-destaque", premiumOnly: false },
    { id: "qr", titulo: "Ler QR Code", icone: "qr-code", rota: "/empresa/loja/ler-qr", premiumOnly: true },
    { id: "pacotes", titulo: "Comprar Pacotes", icone: "wallet", rota: "/empresa/loja/comprar-pacotes", premiumOnly: false },
    { id: "avaliacoes", titulo: "Avaliações", icone: "star", rota: "/empresa/loja/avaliacoes", premiumOnly: true },
    { id: "perfil", titulo: "Perfil", icone: "person", rota: "/empresa/loja/editar-perfil", premiumOnly: false },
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

  const isPremium = assinatura.plano === "premium";
  const beneficios = isPremium ? PLANO_BENEFICIOS.premium : PLANO_BENEFICIOS.free;

  return (
    <View style={styles.container}>
      <AppHeader title="Dashboard" subtitle="Gestão" showNotifications={true} />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Card da Loja - Boas-vindas */}
        <View style={styles.sectionPad}>
          <View style={styles.lojaCard}>
            <View style={styles.greetingRow}>
              <Text style={styles.lojaGreeting}>Olá, {storeName}</Text>
              <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                <Ionicons name="log-out" size={26} color="#FFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.lojaCategory}>Loja</Text>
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
                  <Text style={styles.limiteLabel}>Promoções</Text>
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

            {/* Botão Fazer Upgrade (apenas para Free) */}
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

        {/* 3 Cards Rápidos - Estilo Professor */}
        <View style={styles.quickStatsContainer}>
          <View style={styles.quickStatCard}>
            <Ionicons name="eye" size={28} color="#6D4AFF" />
            <Text style={styles.quickStatValue}>{stats.visualizacoes}</Text>
            <Text style={styles.quickStatLabel}>Visualizações no perfil</Text>
          </View>

          <View style={styles.quickStatCard}>
            <Ionicons name="qr-code" size={28} color="#6D4AFF" />
            <Text style={styles.quickStatValue}>{stats.qrCodesLidos}</Text>
            <Text style={styles.quickStatLabel}>QR Codes lidos</Text>
          </View>

          <View style={styles.quickStatCard}>
            <Ionicons name="star" size={28} color="#6D4AFF" />
            <Text style={styles.quickStatValue}>{stats.clientesMes}</Text>
            <Text style={styles.quickStatLabel}>Avaliações</Text>
          </View>
        </View>

        {/* Gerenciamento */}
        <View style={styles.menuSection}>
          <Text style={styles.menuTitle}>Gerenciamento</Text>
          <View style={styles.menuGrid}>
            {menuItems.map((item) => {
              const isLocked = item.premiumOnly && !isPremium;

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.menuCard,
                    isLocked && styles.menuCardLocked,
                  ]}
                  onPress={() => handleMenuPress(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.iconContainer}>
                    <Ionicons
                      name={item.icone as any}
                      size={32}
                      color={isLocked ? "#CCC" : "#6D4AFF"}
                    />
                    {isLocked && (
                      <View style={styles.lockBadge}>
                        <Ionicons name="lock-closed" size={14} color="#FFF" />
                      </View>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.menuCardTitle,
                      isLocked && styles.menuCardTitleLocked,
                    ]}
                  >
                    {item.titulo}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Modal de Upgrade */}
      <UpgradeModalLoja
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
  sectionPad: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },

  // LOJA CARD (Boas-vindas)
  lojaCard: {
    backgroundColor: "#6D4AFF",
    borderRadius: 20,
    padding: 20,
    minHeight: 100,
    marginBottom: -2,
  },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: -6,
  },
  lojaGreeting: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
    flex: 1,
  },
  lojaCategory: {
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

  // UPGRADE BUTTON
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

  // QUICK STATS CARDS (Professor Style)
  quickStatsContainer: { 
    flexDirection: "row", 
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    gap: 10 
  },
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

  quickStatValue: { 
    fontSize: 18, 
    fontWeight: "700", 
    color: "#1F2937", 
    marginTop: 8 
  },
  quickStatLabel: { 
    fontSize: 12, 
    color: "#6B7280", 
    marginTop: 4,
    textAlign: "center",
  },

  // MENU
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
    paddingVertical: 24,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    gap: 10,
  },
  menuCardLocked: {
    opacity: 0.6,
  },
  menuCardTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1F2937",
    textAlign: "center",
  },
  menuCardTitleLocked: {
    color: "#9CA3AF",
  },
  iconContainer: {
    position: "relative",
  },
  lockBadge: {
    position: "absolute",
    top: -8,
    right: -12,
    backgroundColor: "#FFD700",
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
});
