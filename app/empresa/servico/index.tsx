// app/empresa/servico/index.tsx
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
  servico_categoria?: string;
  servico_especialidade?: string;
  servico_registro?: string;
  servico_preco?: number;
}

export default function ServicoDashboardScreen() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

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

      // Verificar se é serviço
      if (profileData.empresa_tipo !== "servico") {
        Alert.alert("Erro", "Este perfil não é de serviço de saúde");
        router.replace("/empresa/dashboard");
        return;
      }

      setProfile(profileData);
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
      premium: ["perfil", "listagem", "mapa", "destaque", "estatisticas"],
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

  function getCategoriaLabel(categoria?: string) {
    const categorias: { [key: string]: string } = {
      fisioterapeuta: "Fisioterapeuta",
      nutricionista: "Nutricionista",
      personal: "Personal Trainer",
      medico: "Médico Esportivo",
      massagista: "Massagista",
    };
    return categorias[categoria || ""] || "Profissional de Saúde";
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Serviço" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.container}>
        <AppHeader title="Serviço" />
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
        title={`Olá, ${profile.name?.split(" ")[0] || "Profissional"}!`}
        subtitle={getCategoriaLabel(profile.servico_categoria)}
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
        {/* Menu Principal */}
        <View style={styles.menuContainer}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => tentarAcessar("perfil", "/empresa/servico/perfil")}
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
            onPress={() => router.push(`/servico/${profile.id}` as any)}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIcon, { backgroundColor: "#10B98115" }]}>
                <Ionicons name="eye" size={24} color="#10B981" />
              </View>
              <View>
                <Text style={styles.menuItemTitle}>Ver Perfil Público</Text>
                <Text style={styles.menuItemSubtitle}>
                  Como os jogadores veem seu perfil
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/servico" as any)}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIcon, { backgroundColor: "#3B82F615" }]}>
                <Ionicons name="list" size={24} color="#3B82F6" />
              </View>
              <View>
                <Text style={styles.menuItemTitle}>Ver Listagem</Text>
                <Text style={styles.menuItemSubtitle}>
                  Veja todos os serviços disponíveis
                </Text>
              </View>
            </View>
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
            <Text style={styles.recursoText}>Listagem de serviços</Text>
          </View>

          <View style={styles.recursoItem}>
            <Ionicons
              name={verificarAcesso("mapa") ? "checkmark-circle" : "close-circle"}
              size={20}
              color={verificarAcesso("mapa") ? "#10B981" : "#EF4444"}
            />
            <Text style={styles.recursoText}>Localização no mapa</Text>
          </View>

          <View style={styles.recursoItem}>
            <Ionicons
              name={verificarAcesso("destaque") ? "checkmark-circle" : "close-circle"}
              size={20}
              color={verificarAcesso("destaque") ? "#10B981" : "#EF4444"}
            />
            <Text style={styles.recursoText}>Destaque nos resultados</Text>
          </View>

          {!verificarAcesso("mapa") && (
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

        {/* Dicas */}
        <View style={styles.dicasCard}>
          <Ionicons name="bulb" size={24} color="#F59E0B" />
          <Text style={styles.dicasTitle}>Dica para atrair mais clientes</Text>
          <Text style={styles.dicasText}>
            Mantenha seu perfil sempre atualizado com informações completas,
            horários de atendimento e formas de contato. Jogadores Premium
            procuram profissionais qualificados!
          </Text>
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
    marginBottom: 16,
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
  dicasCard: {
    backgroundColor: "#FFFBEB",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#FEF3C7",
  },
  dicasTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#92400E",
    marginTop: 8,
    marginBottom: 8,
  },
  dicasText: {
    fontSize: 14,
    color: "#78350F",
    lineHeight: 20,
  },
});
