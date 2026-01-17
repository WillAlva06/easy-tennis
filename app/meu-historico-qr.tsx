// app/meu-historico-qr.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import AppHeader from "../components/AppHeader";
import BottomTabBar from "../components/BottomTabBar";
import { supabase } from "../lib/supabase";

type Validacao = {
  id: string;
  empresa_tipo: string;
  xp_ganho: number;
  validated_at: string;
  empresa: {
    name: string;
  };
};

export default function MeuHistoricoQRScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [validacoes, setValidacoes] = useState<Validacao[]>([]);
  const [totalXP, setTotalXP] = useState(0);

  useEffect(() => {
    loadHistorico();
  }, []);

  async function loadHistorico() {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        router.back();
        return;
      }

      const { data, error } = await supabase
        .from("qr_validacoes")
        .select(
          `
          id,
          empresa_tipo,
          xp_ganho,
          validated_at,
          empresa:loja_id (
            name
          )
        `
        )
        .eq("usuario_id", user.id)
        .order("validated_at", { ascending: false });

      if (error) throw error;

      // Processar dados (empresa vem como array do Supabase)
      const processedData = (data || []).map((item: any) => ({
        ...item,
        empresa: Array.isArray(item.empresa) ? item.empresa[0] : item.empresa
      }));

      setValidacoes(processedData);

      // Calcular total de XP
      const total = (data || []).reduce((sum, v) => sum + v.xp_ganho, 0);
      setTotalXP(total);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar o histórico");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function onRefresh() {
    setRefreshing(true);
    loadHistorico();
  }

  function formatarData(dataISO: string) {
    const data = new Date(dataISO);
    const hoje = new Date();
    const ontem = new Date(hoje);
    ontem.setDate(ontem.getDate() - 1);

    // Resetar horas para comparação
    hoje.setHours(0, 0, 0, 0);
    ontem.setHours(0, 0, 0, 0);
    const dataComparacao = new Date(data);
    dataComparacao.setHours(0, 0, 0, 0);

    if (dataComparacao.getTime() === hoje.getTime()) {
      return `Hoje às ${data.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      })}`;
    } else if (dataComparacao.getTime() === ontem.getTime()) {
      return `Ontem às ${data.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      })}`;
    } else {
      return data.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }

  function getEmpresaTipoInfo(tipo: string) {
    const map: Record<string, { icon: string; label: string; color: string }> = {
      loja: { icon: "storefront", label: "Loja", color: "#6D4AFF" },
      academia: { icon: "fitness", label: "Academia", color: "#10B981" },
      professor: { icon: "school", label: "Professor", color: "#F59E0B" },
      servico: { icon: "medical", label: "Serviço", color: "#EF4444" },
    };

    return map[tipo] || { icon: "help-circle", label: "Outro", color: "#9CA3AF" };
  }

  function renderValidacao({ item }: { item: Validacao }) {
    const tipoInfo = getEmpresaTipoInfo(item.empresa_tipo);

    return (
      <View style={styles.validacaoCard}>
        <View style={[styles.iconContainer, { backgroundColor: `${tipoInfo.color}20` }]}>
          <Ionicons name={tipoInfo.icon as any} size={24} color={tipoInfo.color} />
        </View>

        <View style={styles.validacaoContent}>
          <Text style={styles.empresaNome}>{item.empresa?.name || "Empresa"}</Text>
          <Text style={styles.empresaTipo}>{tipoInfo.label}</Text>
          <Text style={styles.validacaoData}>{formatarData(item.validated_at)}</Text>
        </View>

        <View style={styles.xpBadge}>
          <Ionicons name="trophy" size={16} color="#FFD700" />
          <Text style={styles.xpText}>+{item.xp_ganho}</Text>
        </View>
      </View>
    );
  }

  function renderEmpty() {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="qr-code-outline" size={80} color="#D1D5DB" />
        <Text style={styles.emptyTitle}>Nenhuma validação ainda</Text>
        <Text style={styles.emptyText}>
          Mostre seu QR Code em lojas, academias, professores e serviços para ganhar XP!
        </Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Histórico de Validações" showBack={true} showNotifications={false} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Histórico de Validações" showBack={true} showNotifications={false} />

      {/* Header com Total de XP */}
      <View style={styles.header}>
        <View style={styles.totalXPCard}>
          <Ionicons name="trophy" size={32} color="#FFD700" />
          <View style={styles.totalXPContent}>
            <Text style={styles.totalXPLabel}>Total de XP Ganho</Text>
            <Text style={styles.totalXPValue}>{totalXP} XP</Text>
          </View>
        </View>
      </View>

      {/* Lista de Validações */}
      <FlatList
        data={validacoes}
        renderItem={renderValidacao}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#6D4AFF"]} />
        }
      />

      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    padding: 20,
    paddingBottom: 12,
  },
  totalXPCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  totalXPContent: {
    flex: 1,
  },
  totalXPLabel: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 4,
  },
  totalXPValue: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1F2937",
  },
  listContent: {
    padding: 20,
    paddingTop: 8,
    paddingBottom: 100,
  },
  validacaoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  validacaoContent: {
    flex: 1,
  },
  empresaNome: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 2,
  },
  empresaTipo: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 4,
  },
  validacaoData: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  xpBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEF3C7",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  xpText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#92400E",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 20,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 22,
  },
});
