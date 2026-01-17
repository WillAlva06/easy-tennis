// app/empresa/academia/torneio/[id]/gerenciar-solicitacoes.tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../../../components/AppHeader";
import { supabase } from "../../../../../lib/supabase";

type Solicitacao = {
  id: string;
  mensagem: string | null;
  status: string;
  created_at: string;
  jogador: {
    id: string;
    name: string;
    email: string;
  };
};

type Torneio = {
  id: string;
  nome: string;
};

export default function GerenciarSolicitacoesScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [torneio, setTorneio] = useState<Torneio | null>(null);
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[]>([]);

  useEffect(() => {
    loadData();
  }, [id]);

  async function loadData() {
    try {
      setLoading(true);

      // Carregar torneio
      const { data: torneioData, error: torneioError } = await supabase
        .from("torneios")
        .select("id, nome")
        .eq("id", id)
        .single();

      if (torneioError) throw torneioError;
      setTorneio(torneioData);

      // Carregar solicitações pendentes
      const { data: solicitacoesData, error: solicitacoesError } = await supabase
        .from("torneio_solicitacoes")
        .select(
          `
          *,
          jogador:profiles!jogador_id(id, name, email)
        `
        )
        .eq("torneio_id", id)
        .eq("status", "pendente")
        .order("created_at", { ascending: false });

      if (solicitacoesError) throw solicitacoesError;

      const solicitacoesFormatadas = (solicitacoesData || []).map((s: any) => ({
        ...s,
        jogador: Array.isArray(s.jogador) ? s.jogador[0] : s.jogador,
      }));

      setSolicitacoes(solicitacoesFormatadas);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar as solicitações");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    loadData();
  }

  async function handleAprovar(solicitacaoId: string) {
    try {
      const { error } = await supabase
        .from("torneio_solicitacoes")
        .update({ status: "aprovada", updated_at: new Date().toISOString() })
        .eq("id", solicitacaoId);

      if (error) throw error;

      Alert.alert("Sucesso", "Solicitação aprovada! O jogador agora pode acessar o torneio.");
      loadData();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível aprovar a solicitação");
    }
  }

  async function handleRejeitar(solicitacaoId: string) {
    Alert.alert(
      "Rejeitar Solicitação",
      "Tem certeza que deseja rejeitar esta solicitação?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Rejeitar",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("torneio_solicitacoes")
                .update({ status: "rejeitada", updated_at: new Date().toISOString() })
                .eq("id", solicitacaoId);

              if (error) throw error;

              Alert.alert("Sucesso", "Solicitação rejeitada");
              loadData();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível rejeitar a solicitação");
            }
          },
        },
      ]
    );
  }

  function formatarData(dataStr: string): string {
    const data = new Date(dataStr);
    const dia = String(data.getDate()).padStart(2, "0");
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const ano = data.getFullYear();
    const hora = data.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${dia}/${mes}/${ano} às ${hora}`;
  }

  function renderSolicitacao({ item }: { item: Solicitacao }) {
    return (
      <View style={styles.solicitacaoCard}>
        <View style={styles.solicitacaoHeader}>
          <TouchableOpacity 
            style={styles.jogadorInfo}
            onPress={() => router.push(`/atleta/${item.jogador?.id}` as any)}
            activeOpacity={0.7}
          >
            <Ionicons name="person-circle" size={40} color="#7D3CFF" />
            <View style={{ flex: 1 }}>
              <Text style={styles.jogadorNome}>
                {item.jogador?.name || "Sem nome"}
                <Text style={styles.verPerfilIcon}> 👁️</Text>
              </Text>
              <Text style={styles.jogadorEmail}>{item.jogador?.email}</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.solicitacaoBody}>
          <View style={styles.infoRow}>
            <Ionicons name="calendar" size={16} color="#666" />
            <Text style={styles.infoText}>{formatarData(item.created_at)}</Text>
          </View>

          {item.mensagem && (
            <View style={styles.mensagemContainer}>
              <Ionicons name="chatbubble-outline" size={16} color="#666" />
              <Text style={styles.mensagemText}>{item.mensagem}</Text>
            </View>
          )}
        </View>

        <View style={styles.solicitacaoActions}>
          <TouchableOpacity
            style={[styles.actionButton, styles.aprovarButton]}
            onPress={() => handleAprovar(item.id)}
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFF" />
            <Text style={styles.actionButtonText}>Aprovar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.rejeitarButton]}
            onPress={() => handleRejeitar(item.id)}
          >
            <Ionicons name="close-circle" size={20} color="#FFF" />
            <Text style={styles.actionButtonText}>Rejeitar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader
          title="Solicitações de Acesso"
          subtitle={torneio?.nome || "Carregando..."}
          showBack
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Solicitações de Acesso"
        subtitle={torneio?.nome || ""}
        showBack
      />

      {solicitacoes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="mail-open-outline" size={80} color="#CCC" />
          <Text style={styles.emptyText}>Nenhuma solicitação pendente</Text>
          <Text style={styles.emptySubtext}>
            As solicitações de acesso ao torneio aparecerão aqui
          </Text>
        </View>
      ) : (
        <FlatList
          data={solicitacoes}
          renderItem={renderSolicitacao}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        />
      )}    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    padding: 16,
  },
  solicitacaoCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  solicitacaoHeader: {
    marginBottom: 12,
  },
  jogadorInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  jogadorNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  verPerfilIcon: {
    fontSize: 14,
    opacity: 0.6,
  },
  jogadorEmail: {
    fontSize: 13,
    color: "#666",
    marginTop: 2,
  },
  solicitacaoBody: {
    gap: 8,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#666",
  },
  mensagemContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#F8F9FA",
    padding: 12,
    borderRadius: 8,
  },
  mensagemText: {
    fontSize: 14,
    color: "#333",
    flex: 1,
    lineHeight: 20,
  },
  solicitacaoActions: {
    flexDirection: "row",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingTop: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 10,
    gap: 6,
  },
  aprovarButton: {
    backgroundColor: "#27C46E",
  },
  rejeitarButton: {
    backgroundColor: "#FF6B6B",
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#999",
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#CCC",
    marginTop: 8,
    textAlign: "center",
  },
});
