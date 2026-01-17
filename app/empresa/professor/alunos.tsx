// app/empresa/professor/alunos.tsx
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

interface Jogador {
  id: string;
  name: string;
  avatar_url?: string;
  jogador_nivel?: string;
  jogador_localizacao?: string;
  plano_atual: string;
}

export default function BuscarAlunosScreen() {
  const [loading, setLoading] = useState(true);
  const [jogadores, setJogadores] = useState<Jogador[]>([]);
  const [busca, setBusca] = useState("");
  const [isPremium, setIsPremium] = useState(false);

  useEffect(() => {
    verificarPlano();
    carregarJogadores();
  }, []);

  async function verificarPlano() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data } = await supabase
        .from("profiles")
        .select("plano_atual")
        .eq("id", user.id)
        .single();

      setIsPremium(data?.plano_atual === "premium");
    } catch (error) {
    }
  }

  async function carregarJogadores() {
    try {
      setLoading(true);

      // Buscar apenas jogadores Premium
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("empresa_tipo", "jogador")
        .eq("plano_atual", "premium")
        .order("name");

      if (error) throw error;

      setJogadores(data || []);
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar os jogadores");
    } finally {
      setLoading(false);
    }
  }

  function filtrarJogadores() {
    if (!busca.trim()) return jogadores;

    const termo = busca.toLowerCase();
    return jogadores.filter(
      (j) =>
        j.name?.toLowerCase().includes(termo) ||
        j.jogador_nivel?.toLowerCase().includes(termo) ||
        j.jogador_localizacao?.toLowerCase().includes(termo)
    );
  }

  function verPerfil(jogadorId: string) {
    router.push(`/jogador/${jogadorId}` as any);
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Buscar Alunos" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!isPremium) {
    return (
      <View style={styles.container}>
        <AppHeader title="Buscar Alunos" showBack />
        <View style={styles.premiumContainer}>
          <Ionicons name="lock-closed" size={64} color="#F59E0B" />
          <Text style={styles.premiumTitle}>Recurso Premium</Text>
          <Text style={styles.premiumText}>
            Faça upgrade para Premium para buscar e convidar alunos
          </Text>
          <TouchableOpacity
            style={styles.botaoUpgrade}
            onPress={() => router.back()}
          >
            <Text style={styles.botaoUpgradeText}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const jogadoresFiltrados = filtrarJogadores();

  return (
    <View style={styles.container}>
      <AppHeader
        title="Buscar Alunos"
        subtitle="Encontre jogadores Premium"
        showBack
      />

      {/* Barra de Busca */}
      <View style={styles.buscaContainer}>
        <Ionicons name="search" size={20} color="#9CA3AF" />
        <TextInput
          style={styles.buscaInput}
          placeholder="Buscar por nome, nível ou localização..."
          value={busca}
          onChangeText={setBusca}
        />
        {busca.length > 0 && (
          <TouchableOpacity onPress={() => setBusca("")}>
            <Ionicons name="close-circle" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {jogadoresFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={64} color="#CCC" />
            <Text style={styles.emptyText}>
              {busca.trim()
                ? "Nenhum jogador encontrado"
                : "Nenhum jogador Premium disponível"}
            </Text>
          </View>
        ) : (
          jogadoresFiltrados.map((jogador) => (
            <TouchableOpacity
              key={jogador.id}
              style={styles.jogadorCard}
              onPress={() => verPerfil(jogador.id)}
            >
              <View style={styles.jogadorInfo}>
                {jogador.avatar_url ? (
                  <Image
                    source={{ uri: jogador.avatar_url }}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Ionicons name="person" size={24} color="#9CA3AF" />
                  </View>
                )}
                <View style={styles.jogadorDetalhes}>
                  <View style={styles.jogadorHeader}>
                    <Text style={styles.jogadorNome}>{jogador.name}</Text>
                    <View style={styles.premiumBadge}>
                      <Ionicons name="star" size={12} color="#F59E0B" />
                      <Text style={styles.premiumBadgeText}>Premium</Text>
                    </View>
                  </View>
                  {jogador.jogador_nivel && (
                    <Text style={styles.jogadorNivel}>
                      Nível: {jogador.jogador_nivel}
                    </Text>
                  )}
                  {jogador.jogador_localizacao && (
                    <View style={styles.localizacaoContainer}>
                      <Ionicons
                        name="location-outline"
                        size={14}
                        color="#6B7280"
                      />
                      <Text style={styles.jogadorLocalizacao}>
                        {jogador.jogador_localizacao}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          ))
        )}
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
  premiumContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  premiumTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    marginTop: 16,
  },
  premiumText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 8,
  },
  botaoUpgrade: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    marginTop: 24,
  },
  botaoUpgradeText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  buscaContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    margin: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  buscaInput: {
    flex: 1,
    fontSize: 16,
    color: "#111827",
  },
  scrollContent: {
    padding: 16,
    paddingTop: 0,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
    textAlign: "center",
  },
  jogadorCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  jogadorInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
  },
  jogadorDetalhes: {
    flex: 1,
  },
  jogadorHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  jogadorNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  premiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  premiumBadgeText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#F59E0B",
  },
  jogadorNivel: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 4,
  },
  localizacaoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  jogadorLocalizacao: {
    fontSize: 13,
    color: "#6B7280",
  },
});
