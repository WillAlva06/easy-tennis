// app/empresa/professor/index.tsx
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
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
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { supabase } from "../../../lib/supabase";

interface Profile {
  id: string;
  name: string;
  empresa_tipo: string;
  plano_atual: string;
  trial_ends_at: string | null;
  professor_especialidades?: string[];
  professor_cbt?: string;
  professor_preco_hora?: number;
  professor_localizacao?: string;
  professor_whatsapp?: string;
}

export default function ProfessorDashboardScreen() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [convitesRecebidos, setConvitesRecebidos] = useState(0);
  const [convitesEnviados, setConvitesEnviados] = useState(0);

  useEffect(() => {
    carregarDados();
  }, []);

  async function carregarDados() {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      // Carregar perfil
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileError) throw profileError;

      // Verificar se é professor
      if (profileData.empresa_tipo !== "professor") {
        Alert.alert("Erro", "Este perfil não é de professor");
        router.replace("/empresa/dashboard");
        return;
      }

      setProfile(profileData);

      // Carregar estatísticas de convites (apenas Premium)
      if (profileData.plano_atual === "premium") {
        const { count: recebidos } = await supabase
          .from("convites_aula")
          .select("*", { count: "exact", head: true })
          .eq("professor_id", user.id)
          .eq("status", "pendente");

        const { count: enviados } = await supabase
          .from("convites_aula")
          .select("*", { count: "exact", head: true })
          .eq("professor_id", user.id);

        setConvitesRecebidos(recebidos || 0);
        setConvitesEnviados(enviados || 0);
      }
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar os dados");
    } finally {
      setLoading(false);
    }
  }

  function verificarAcesso(recurso: string): boolean {
    if (!profile) return false;

    const plano = profile.plano_atual;

    // Recursos por plano
    const acessos: { [key: string]: string[] } = {
      free: [],
      basico: ["perfil", "listagem"],
      premium: ["perfil", "listagem", "convites", "estatisticas", "destaque"],
    };

    return acessos[plano]?.includes(recurso) || false;
  }

  function tentarAcessar(recurso: string, rota: string) {
    if (verificarAcesso(recurso)) {
      router.push(rota as any);
    } else {
      setShowUpgradeModal(true);
    }
  }

  function getStatusPlano() {
    if (!profile) return { texto: "", cor: "" };

    if (profile.plano_atual === "free" && profile.trial_ends_at) {
      const diasRestantes = Math.ceil(
        (new Date(profile.trial_ends_at).getTime() - new Date().getTime()) /
          (1000 * 60 * 60 * 24)
      );
      return {
        texto: `Trial Premium - ${diasRestantes} dias restantes`,
        cor: "#F59E0B",
      };
    }

    const planos: { [key: string]: { texto: string; cor: string } } = {
      free: { texto: "Plano Gratuito", cor: "#6B7280" },
      basico: { texto: "Plano Básico", cor: "#3B82F6" },
      premium: { texto: "Plano Premium", cor: "#10B981" },
    };

    return planos[profile.plano_atual] || planos.free;
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Professor" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.container}>
        <AppHeader title="Professor" />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Erro ao carregar perfil</Text>
        </View>
      </View>
    );
  }

  const statusPlano = getStatusPlano();

  return (
    <View style={styles.container}>
      <AppHeader
        title={`Olá, ${profile.name?.split(" ")[0] || "Professor"}!`}
        subtitle="Gerencie suas aulas e alunos"
      />

      {/* Status do Plano */}
      <View style={[styles.planoCard, { backgroundColor: statusPlano.cor + "15" }]}>
        <View style={styles.planoInfo}>
          <Ionicons name="shield-checkmark" size={24} color={statusPlano.cor} />
          <Text style={[styles.planoTexto, { color: statusPlano.cor }]}>
            {statusPlano.texto}
          </Text>
        </View>
        {profile.plano_atual !== "premium" && (
          <TouchableOpacity
            style={[styles.botaoUpgrade, { backgroundColor: statusPlano.cor }]}
            onPress={() => setShowUpgradeModal(true)}
          >
            <Text style={styles.botaoUpgradeText}>Upgrade</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Estatísticas - Apenas Premium */}
        {verificarAcesso("estatisticas") && (
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Ionicons name="mail-unread" size={28} color="#6D4AFF" />
              <Text style={styles.statNumber}>{convitesRecebidos}</Text>
              <Text style={styles.statLabel}>Convites Pendentes</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="send" size={28} color="#10B981" />
              <Text style={styles.statNumber}>{convitesEnviados}</Text>
              <Text style={styles.statLabel}>Convites Enviados</Text>
            </View>
          </View>
        )}

        {/* Menu Principal */}
        <View style={styles.menuContainer}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => tentarAcessar("perfil", "/empresa/professor/perfil")}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIcon, { backgroundColor: "#6D4AFF15" }]}>
                <Ionicons name="person" size={24} color="#6D4AFF" />
              </View>
              <View>
                <Text style={styles.menuItemTitle}>Meu Perfil</Text>
                <Text style={styles.menuItemSubtitle}>
                  Edite suas informações profissionais
                </Text>
              </View>
            </View>
            {!verificarAcesso("perfil") && (
              <View style={styles.lockBadge}>
                <Ionicons name="lock-closed" size={16} color="#F59E0B" />
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => tentarAcessar("convites", "/empresa/professor/convites")}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIcon, { backgroundColor: "#10B98115" }]}>
                <Ionicons name="calendar" size={24} color="#10B981" />
              </View>
              <View>
                <Text style={styles.menuItemTitle}>Convites de Aula</Text>
                <Text style={styles.menuItemSubtitle}>
                  Gerencie convites de alunos
                </Text>
              </View>
            </View>
            {!verificarAcesso("convites") && (
              <View style={styles.lockBadge}>
                <Ionicons name="lock-closed" size={16} color="#F59E0B" />
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/empresa/professor/alunos")}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIcon, { backgroundColor: "#3B82F615" }]}>
                <Ionicons name="people" size={24} color="#3B82F6" />
              </View>
              <View>
                <Text style={styles.menuItemTitle}>Buscar Alunos</Text>
                <Text style={styles.menuItemSubtitle}>
                  Encontre novos alunos Premium
                </Text>
              </View>
            </View>
            {!verificarAcesso("convites") && (
              <View style={styles.lockBadge}>
                <Ionicons name="lock-closed" size={16} color="#F59E0B" />
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Informações do Plano */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Recursos do seu plano</Text>
          
          <View style={styles.recursoItem}>
            <Ionicons
              name={verificarAcesso("perfil") ? "checkmark-circle" : "close-circle"}
              size={20}
              color={verificarAcesso("perfil") ? "#10B981" : "#EF4444"}
            />
            <Text style={styles.recursoText}>Perfil profissional completo</Text>
          </View>

          <View style={styles.recursoItem}>
            <Ionicons
              name={verificarAcesso("listagem") ? "checkmark-circle" : "close-circle"}
              size={20}
              color={verificarAcesso("listagem") ? "#10B981" : "#EF4444"}
            />
            <Text style={styles.recursoText}>Listagem no mapa de professores</Text>
          </View>

          <View style={styles.recursoItem}>
            <Ionicons
              name={verificarAcesso("convites") ? "checkmark-circle" : "close-circle"}
              size={20}
              color={verificarAcesso("convites") ? "#10B981" : "#EF4444"}
            />
            <Text style={styles.recursoText}>Sistema de convites bilaterais</Text>
          </View>

          <View style={styles.recursoItem}>
            <Ionicons
              name={verificarAcesso("destaque") ? "checkmark-circle" : "close-circle"}
              size={20}
              color={verificarAcesso("destaque") ? "#10B981" : "#EF4444"}
            />
            <Text style={styles.recursoText}>Destaque nos resultados de busca</Text>
          </View>

          {!verificarAcesso("convites") && (
            <TouchableOpacity
              style={styles.botaoUpgradeFull}
              onPress={() => setShowUpgradeModal(true)}
            >
              <Text style={styles.botaoUpgradeFullText}>
                Fazer Upgrade para Premium
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      <UpgradeModal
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
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    fontSize: 16,
    color: "#EF4444",
  },
  planoCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
  },
  planoInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  planoTexto: {
    fontSize: 16,
    fontWeight: "700",
  },
  botaoUpgrade: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  botaoUpgradeText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  scrollContent: {
    padding: 16,
  },
  statsContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: "700",
    color: "#111827",
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
    textAlign: "center",
  },
  menuContainer: {
    gap: 12,
    marginBottom: 20,
  },
  menuItem: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  menuItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  menuIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  menuItemTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 2,
  },
  menuItemSubtitle: {
    fontSize: 13,
    color: "#6B7280",
  },
  lockBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FEF3C7",
    justifyContent: "center",
    alignItems: "center",
  },
  infoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  recursoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  recursoText: {
    fontSize: 14,
    color: "#6B7280",
  },
  botaoUpgradeFull: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 16,
  },
  botaoUpgradeFullText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
});
