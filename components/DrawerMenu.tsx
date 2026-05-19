// components/DrawerMenu.tsx
// ✅ VERSÃO CORRIGIDA COM MODAL E OPÇÃO DE DESATIVAR

import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
  Alert,
  Dimensions,
} from "react-native";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

interface ProfileData {
  id: string;
  name: string;
  username: string;
  foto_url: string | null;
  plan_type?: string;
  plano_expira_em?: string;
  preco_sessao?: number;
  whatsapp?: string;
  categoria?: string;
  categoria_sugerida?: string;
  xp?: number;
  xp_proximo_nivel?: number;
  level?: number;
  latitude?: number;
  longitude?: number;
}

interface DrawerMenuProps {
  onClose: () => void;
}

interface MenuItem {
  id: string;
  title: string;
  icon: string;
  route?: string;
  action?: () => void;
}

// ✅ AVATARES COM IONICONS (sempre funcionam!)
const AVATARES = [
  { icon: "tennisball", color: "#6D4AFF", bg: "#F5F0FF" },
  { icon: "trophy", color: "#10B981", bg: "#ECFDF5" },
  { icon: "star", color: "#EF4444", bg: "#FEF2F2" },
  { icon: "heart", color: "#EC4899", bg: "#FDF2F8" },
  { icon: "flash", color: "#3B82F6", bg: "#EFF6FF" },
  { icon: "flame", color: "#F59E0B", bg: "#FFFBEB" },
  { icon: "rocket", color: "#8B5CF6", bg: "#FAF5FF" },
  { icon: "diamond", color: "#14B8A6", bg: "#F0FDFA" },
  { icon: "shield-checkmark", color: "#06B6D4", bg: "#ECFEFF" },
  { icon: "medal", color: "#F97316", bg: "#FFF7ED" },
  { icon: "sparkles", color: "#A855F7", bg: "#FAF5FF" },
  { icon: "planet", color: "#6366F1", bg: "#EEF2FF" },
];

const screenWidth = Dimensions.get("window").width;
const drawerWidth = screenWidth * 0.85;

// 🎯 Calcular nível e XP corretamente (XP acumulativo)
function calcularNivelEXP(xpTotal: number) {
  const nivel = Math.floor(xpTotal / 100) + 1;
  const xpProximoNivel = nivel * 100;
  return { nivel, xpAtual: xpTotal, xpProximoNivel };
}

export default function DrawerMenu({ onClose }: DrawerMenuProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);

  useEffect(() => {
    loadProfile();
  }, [user]);

  async function loadProfile() {
    try {
      if (!user?.id) return;

      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, username, foto_url, plan_type, plano_expira_em, preco_sessao, whatsapp, categoria, categoria_sugerida, xp, xp_proximo_nivel, level, latitude, longitude")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      setProfile(data);
    } catch (err) {
      console.error("Erro ao carregar perfil:", err);
    }
  }

  // ✅ FUNÇÃO: Renderizar avatar ou foto
  function renderAvatar(url: string | null | undefined, size: number = 44) {
    // Se começa com "avatar_", é um ícone do Ionicons
    if (url && url.startsWith("avatar_")) {
      const index = parseInt(url.replace("avatar_", ""));
      const avatar = AVATARES[index];
      if (avatar) {
        return (
          <View
            style={[
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: avatar.bg,
                justifyContent: "center",
                alignItems: "center",
                borderWidth: 2,
                borderColor: "#6D4AFF",
              },
            ]}
          >
            <Ionicons name={avatar.icon as any} size={size * 0.5} color={avatar.color} />
          </View>
        );
      }
    }

    // Se é uma URL normal (http, file, ou Supabase), mostrar imagem
    if (url && (url.startsWith("http") || url.startsWith("file") || url.includes("supabase"))) {
      return (
        <Image
          source={{ uri: url }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: "#6D4AFF",
          }}
        />
      );
    }

    // Placeholder padrão
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: "#F3F4F6",
          justifyContent: "center",
          alignItems: "center",
          borderWidth: 2,
          borderColor: "#6D4AFF",
        }}
      >
        <Ionicons name="person" size={size * 0.5} color="#6D4AFF" />
      </View>
    );
  }

  // ✅ NOVO: Função para ATIVAR localização
  async function handleAtivarLocalizacao() {
    Alert.alert(
      "📍 Ativar Localização",
      "Deseja ativar sua localização para receber promoções de empresas próximas?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Ativar",
          onPress: async () => {
            setLoadingLocation(true);
            try {
              // Pedir permissão de localização
              const { status } = await Location.requestForegroundPermissionsAsync();
              
              if (status !== "granted") {
                Alert.alert(
                  "Permissão Negada",
                  "Precisamos de acesso à sua localização para enviar promoções de empresas próximas."
                );
                setLoadingLocation(false);
                return;
              }

              // Obter localização atual
              const location = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
              });

              const latitude = location.coords.latitude;
              const longitude = location.coords.longitude;

              // Salvar no banco de dados
              const { error } = await supabase
                .from("profiles")
                .update({
                  latitude,
                  longitude,
                })
                .eq("id", user?.id);

              if (error) {
                throw error;
              }

              // Recarregar perfil
              await loadProfile();

              // Fechar menu
              onClose();

              Alert.alert(
                "Sucesso! 🎉",
                "Sua localização foi salva! Agora você receberá promoções de empresas próximas."
              );
            } catch (error) {
              console.error("Erro ao obter localização:", error);
              Alert.alert(
                "Erro",
                "Não foi possível obter sua localização. Verifique se o GPS está ativado."
              );
            } finally {
              setLoadingLocation(false);
            }
          },
        },
      ]
    );
  }

  // ✅ NOVO: Função para DESATIVAR localização
  async function handleDesativarLocalizacao() {
    Alert.alert(
      "Desativar Localização",
      "Tem certeza que deseja desativar sua localização? Você não receberá mais promoções de empresas próximas.",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Desativar",
          style: "destructive",
          onPress: async () => {
            setLoadingLocation(true);
            try {
              // Limpar localização no banco de dados
              const { error } = await supabase
                .from("profiles")
                .update({
                  latitude: null,
                  longitude: null,
                })
                .eq("id", user?.id);

              if (error) {
                throw error;
              }

              // Recarregar perfil
              await loadProfile();

              // Fechar menu
              onClose();

              Alert.alert(
                "Desativado",
                "Sua localização foi removida."
              );
            } catch (error) {
              console.error("Erro ao desativar localização:", error);
              Alert.alert(
                "Erro",
                "Não foi possível desativar sua localização."
              );
            } finally {
              setLoadingLocation(false);
            }
          },
        },
      ]
    );
  }

  const menuItems: MenuItem[] = [
    { id: "editar-perfil", title: "Editar Perfil", icon: "pencil", route: "/edit-profile" },
    { id: "assinatura", title: "Assinatura", icon: "card", route: "/subscription" },
    { id: "notificacoes", title: "Notificações", icon: "notifications", route: "/configuracoes/notificacoes" },
    { id: "whatsapp", title: "Visibilidade do WhatsApp", icon: "logo-whatsapp", action: () => handleWhatsAppVisibility() },
    // ✅ NOVO: Item de localização (muda dependendo do estado)
    { 
      id: "localizacao", 
      title: profile?.latitude && profile?.longitude ? "✓ Localização Ativada" : "Permitir Localização", 
      icon: profile?.latitude && profile?.longitude ? "location" : "location-outline", 
      action: () => profile?.latitude && profile?.longitude ? handleDesativarLocalizacao() : handleAtivarLocalizacao()
    },
    { id: "sobre", title: "Sobre o App", icon: "information-circle", route: "/sobre" },
    { id: "termos", title: "Termos e Privacidade", icon: "document-text", route: "/legal/termos-de-uso" },
    { id: "suporte", title: "Suporte", icon: "help-circle", route: "/suporte" },
  ];

  function handleMenuPress(route: string) {
    onClose();
    router.push(route as any);
  }

  async function handleWhatsAppVisibility() {
    Alert.alert(
      "Visibilidade do WhatsApp",
      "Deseja mostrar ou ocultar seu WhatsApp no perfil?",
      [
        {
          text: "Mostrar",
          onPress: async () => {
            try {
              await supabase
                .from("profiles")
                .update({ whatsapp_visivel: true })
                .eq("id", user?.id);
              
              await loadProfile();
              onClose();
              
              Alert.alert("Sucesso", "WhatsApp será visível no seu perfil");
            } catch (err) {
              console.error("Erro ao atualizar visibilidade:", err);
              Alert.alert("Erro", "Não foi possível atualizar a visibilidade");
            }
          },
        },
        {
          text: "Ocultar",
          onPress: async () => {
            try {
              await supabase
                .from("profiles")
                .update({ whatsapp_visivel: false })
                .eq("id", user?.id);
              
              await loadProfile();
              onClose();
              
              Alert.alert("Sucesso", "WhatsApp será oculto no seu perfil");
            } catch (err) {
              console.error("Erro ao atualizar visibilidade:", err);
              Alert.alert("Erro", "Não foi possível atualizar a visibilidade");
            }
          },
        },
        { text: "Cancelar", style: "cancel" },
      ]
    );
  }

  async function handleLogout() {
    Alert.alert("Sair", "Tem certeza que deseja sair?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Sair",
        style: "destructive",
        onPress: async () => {
          try {
            await supabase.auth.signOut();
            router.replace("auth/login" as any);
          } catch (err) {
            Alert.alert("Erro", "Erro ao fazer logout");
          }
        },
      },
    ]);
  }

  const getPlanBadgeColor = () => {
    return profile?.plan_type === "premium" ? "#6D4AFF" : "#9CA3AF";
  };

  // 🎯 Calcular valores de XP
  const xpTotal = profile?.xp || 0;
  const { nivel, xpAtual, xpProximoNivel } = calcularNivelEXP(xpTotal);

  return (
    <View style={[styles.container, { width: drawerWidth }]}>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* HEADER DO DRAWER */}
        <View style={styles.header}>
          {renderAvatar(profile?.foto_url, 44)}

          <View style={styles.profileInfo}>
            <Text style={styles.profileName} numberOfLines={1}>
              {profile?.name || "Usuário"}
            </Text>
            <View style={[styles.planBadge, { backgroundColor: getPlanBadgeColor() }]}>
              <Text style={styles.planBadgeText}>
                {profile?.plan_type === "premium" ? "Premium" : "Free"}
              </Text>
            </View>
          </View>

          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={20} color="#111827" />
          </TouchableOpacity>
        </View>

        {/* PROFILE SUMMARY */}
        <View style={styles.summaryContainer}>
          {/* TOP: Categoria Escolhida vs Sugerida */}
          <View style={styles.categoriesRow}>
            <View style={styles.categoryBox}>
              <Text style={styles.categoryLabel}>Categoria escolhida</Text>
              <Text style={styles.categoryValue}>{profile?.categoria || "—"}</Text>
            </View>
            <View style={styles.categoryBox}>
              <Text style={styles.categoryLabel}>Categoria sugerida</Text>
              <Text style={styles.categoryValue}>{profile?.categoria_sugerida || "—"}</Text>
            </View>
          </View>

          {/* MIDDLE: Nível */}
          <View style={styles.levelContainer}>
            <Text style={styles.levelLabel}>Nível:</Text>
            <Text style={styles.levelValue}>{nivel}</Text>
          </View>

          {/* BOTTOM: XP com barra */}
          <View style={styles.xpContainer}>
            <View style={styles.xpHeader}>
              <Text style={styles.xpLabel}>XP</Text>
              <Text style={styles.xpValue}>
                {xpAtual} / {xpProximoNivel}
              </Text>
            </View>
            <View style={styles.xpBar}>
              <View
                style={[
                  styles.xpBarFill,
                  {
                    width: `${Math.min((xpAtual / xpProximoNivel) * 100, 100)}%`,
                  },
                ]}
              />
            </View>
          </View>
        </View>

        <View style={styles.divider} />

        {/* MENU ITEMS */}
        {menuItems.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.menuItem}
            onPress={() => item.route ? handleMenuPress(item.route) : item.action?.()}
            activeOpacity={0.7}
            disabled={loadingLocation && item.id === "localizacao"}
          >
            <View style={styles.menuItemLeft}>
              <View style={[
                styles.iconWrapper,
                item.id === "localizacao" && profile?.latitude && profile?.longitude ? styles.iconWrapperActive : {}
              ]}>
                <Ionicons 
                  name={item.icon as any} 
                  size={18} 
                  color={item.id === "localizacao" && profile?.latitude && profile?.longitude ? "#10B981" : "#6D4AFF"} 
                />
              </View>
              <Text style={styles.menuItemTitle}>{item.title}</Text>
            </View>
            {loadingLocation && item.id === "localizacao" ? (
              <Text style={{ fontSize: 12, color: "#9CA3AF" }}>...</Text>
            ) : (
              <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
            )}
          </TouchableOpacity>
        ))}

        <View style={styles.divider} />

        {/* LOGOUT */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.7}
        >
          <View style={styles.iconWrapper}>
            <Ionicons name="log-out-outline" size={18} color="#EF4444" />
          </View>
          <Text style={styles.logoutText}>Sair</Text>
        </TouchableOpacity>

        <View style={styles.spacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: "100%",
    backgroundColor: "#FFF",
  },
  content: {
    paddingHorizontal: 15,
  },
  // ============ HEADER ============
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 55,
    paddingBottom: 8,
    gap: 10,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  planBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 24,
  },
  planBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  // ============ SUMMARY ============
  summaryContainer: {
    backgroundColor: "#6D4AFF",
    borderRadius: 8,
    padding: 12,
    marginTop: 4,
    marginBottom: 8,
    gap: 10,
  },
  // TOP: Categories side by side
  categoriesRow: {
    flexDirection: "row",
    gap: 8,
  },
  categoryBox: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  categoryLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#ffe600",
    marginBottom: 2,
  },
  categoryValue: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ffffff",
    textAlign: "center",
  },
  // MIDDLE: Level
  levelContainer: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  levelLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#ffffff",
  },
  levelValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#ffffff",
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  summaryItem: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#ffffff",
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: "700",
    color: "#ffffff",
  },
  summaryDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    marginHorizontal: 8,
  },
  suggestedCategory: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 6,
    marginBottom: 8,
  },
  suggestedCategoryText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#ffd900",
  },
  // BOTTOM: XP
  xpContainer: {
    gap: 4,
  },
  xpHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  xpLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#ffffff",
  },
  xpValue: {
    fontSize: 10,
    fontWeight: "600",
    color: "#ffffff",
  },
  xpBar: {
    height: 6,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 3,
    overflow: "hidden",
  },
  xpBarFill: {
    height: "100%",
    backgroundColor: "#FCD34D",
    borderRadius: 3,
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 8,
  },
  // ============ MENU ITEMS ============
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  menuItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  iconWrapper: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: "#F9FAFB",
    justifyContent: "center",
    alignItems: "center",
  },
  iconWrapperActive: {
    backgroundColor: "#ECFDF5",
  },
  menuItemTitle: {
    fontSize: 13,
    fontWeight: "500",
    color: "#111827",
  },
  // ============ LOGOUT ============
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#EF4444",
  },
  spacer: {
    height: 40,
  },
});
