// app/empresa/academia/ranking/[id]/editar-partidas.tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../../../components/AppHeader";
import { supabase } from "../../../../../lib/supabase";

interface Partida {
  id: string;
  jogador1_id: string;
  jogador2_id: string;
  jogador1: { name: string };
  jogador2: { name: string };
  placar_jogador1: number[];
  placar_jogador2: number[];
  vencedor_id: string;
  pontos_jogador1: number;
  pontos_jogador2: number;
  data_partida: string;
  status: string;
}

export default function EditarPartidasScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [partidaSelecionada, setPartidaSelecionada] = useState<Partida | null>(null);
  const [placarEditado, setPlacarEditado] = useState<{
    jogador1: string[];
    jogador2: string[];
  }>({ jogador1: [], jogador2: [] });

  useEffect(() => {
    loadPartidas();
  }, []);

  async function loadPartidas() {
    try {
      const { data, error } = await supabase
        .from("ranking_partidas")
        .select(`
          *,
          jogador1:profiles!jogador1_id(name),
          jogador2:profiles!jogador2_id(name)
        `)
        .eq("ranking_id", id)
        .order("data_partida", { ascending: false });

      if (error) throw error;

      setPartidas(data || []);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar as partidas");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function abrirModalEdicao(partida: Partida) {
    setPartidaSelecionada(partida);
    setPlacarEditado({
      jogador1: partida.placar_jogador1.map(String),
      jogador2: partida.placar_jogador2.map(String),
    });
    setModalVisible(true);
  }

  async function salvarEdicao() {
    if (!partidaSelecionada) return;

    try {
      const placar1 = placarEditado.jogador1.map((p) => parseInt(p) || 0);
      const placar2 = placarEditado.jogador2.map((p) => parseInt(p) || 0);

      // Validar placar
      if (placar1.length === 0 || placar2.length === 0) {
        Alert.alert("Erro", "Preencha todos os sets");
        return;
      }

      // Calcular vencedor
      const setsJogador1 = placar1.filter((p, i) => p > placar2[i]).length;
      const setsJogador2 = placar2.filter((p, i) => p > placar1[i]).length;
      const vencedorId =
        setsJogador1 > setsJogador2
          ? partidaSelecionada.jogador1_id
          : partidaSelecionada.jogador2_id;

      // Atualizar partida
      const { error } = await supabase
        .from("ranking_partidas")
        .update({
          placar_jogador1: placar1,
          placar_jogador2: placar2,
          vencedor_id: vencedorId,
        })
        .eq("id", partidaSelecionada.id);

      if (error) throw error;

      Alert.alert("Sucesso!", "Placar atualizado com sucesso!");
      setModalVisible(false);
      loadPartidas();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível salvar as alterações");
    }
  }

  async function excluirPartida(partidaId: string) {
    Alert.alert(
      "Excluir Partida",
      "Tem certeza que deseja excluir esta partida? Esta ação não pode ser desfeita.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("ranking_partidas")
                .delete()
                .eq("id", partidaId);

              if (error) throw error;

              Alert.alert("Sucesso!", "Partida excluída com sucesso!");
              loadPartidas();
            } catch (error) {
              Alert.alert("Erro", "Não foi possível excluir a partida");
            }
          },
        },
      ]
    );
  }

  function renderPartida({ item }: { item: Partida }) {
    const placar = item.placar_jogador1
      .map((p1, i) => `${p1}-${item.placar_jogador2[i]}`)
      .join(", ");

    const vencedor =
      item.vencedor_id === item.jogador1_id
        ? item.jogador1.name
        : item.jogador2.name;

    return (
      <View style={styles.partidaCard}>
        <View style={styles.partidaHeader}>
          <Text style={styles.partidaData}>
            {new Date(item.data_partida).toLocaleDateString("pt-BR")}
          </Text>
          <View
            style={[
              styles.statusBadge,
              item.status === "validada"
                ? styles.statusValidada
                : styles.statusPendente,
            ]}
          >
            <Text style={styles.statusText}>
              {item.status === "validada" ? "Validada" : "Pendente"}
            </Text>
          </View>
        </View>

        <View style={styles.partidaJogadores}>
          <View style={styles.jogadorRow}>
            <Text
              style={[
                styles.jogadorNome,
                item.vencedor_id === item.jogador1_id && styles.vencedor,
              ]}
            >
              {item.jogador1.name}
            </Text>
            {item.vencedor_id === item.jogador1_id && (
              <Ionicons name="trophy" size={16} color="#FFB800" />
            )}
          </View>

          <Text style={styles.placar}>{placar}</Text>

          <View style={styles.jogadorRow}>
            <Text
              style={[
                styles.jogadorNome,
                item.vencedor_id === item.jogador2_id && styles.vencedor,
              ]}
            >
              {item.jogador2.name}
            </Text>
            {item.vencedor_id === item.jogador2_id && (
              <Ionicons name="trophy" size={16} color="#FFB800" />
            )}
          </View>
        </View>

        <View style={styles.partidaPontos}>
          <Text style={styles.pontosText}>
            Pontos: {item.pontos_jogador1} x {item.pontos_jogador2}
          </Text>
        </View>

        <View style={styles.partidaActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => abrirModalEdicao(item)}
          >
            <Ionicons name="create-outline" size={20} color="#7D3CFF" />
            <Text style={styles.actionButtonText}>Editar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => excluirPartida(item.id)}
          >
            <Ionicons name="trash-outline" size={20} color="#FF6B6B" />
            <Text style={[styles.actionButtonText, { color: "#FF6B6B" }]}>
              Excluir
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Editar Partidas" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Editar Partidas" />

      {partidas.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="tennisball-outline" size={80} color="#CCC" />
          <Text style={styles.emptyTitle}>Nenhuma partida registrada</Text>
          <Text style={styles.emptyText}>
            As partidas registradas pelos jogadores aparecerão aqui.
          </Text>
        </View>
      ) : (
        <FlatList
          data={partidas}
          renderItem={renderPartida}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadPartidas();
              }}
              colors={["#7D3CFF"]}
            />
          }
        />
      )}

      {/* Modal de Edição */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar Placar</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={28} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {partidaSelecionada && (
                <>
                  <Text style={styles.jogadorLabel}>
                    {partidaSelecionada.jogador1.name}
                  </Text>
                  <View style={styles.setsContainer}>
                    {placarEditado.jogador1.map((placar, index) => (
                      <TextInput
                        key={index}
                        style={styles.setInput}
                        value={placar}
                        onChangeText={(text) => {
                          const novo = [...placarEditado.jogador1];
                          novo[index] = text;
                          setPlacarEditado({ ...placarEditado, jogador1: novo });
                        }}
                        keyboardType="numeric"
                        maxLength={2}
                      />
                    ))}
                    <TouchableOpacity
                      style={styles.addSetButton}
                      onPress={() => {
                        if (placarEditado.jogador1.length < 5) {
                          setPlacarEditado({
                            jogador1: [...placarEditado.jogador1, "0"],
                            jogador2: [...placarEditado.jogador2, "0"],
                          });
                        }
                      }}
                    >
                      <Ionicons name="add-circle" size={24} color="#7D3CFF" />
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.jogadorLabel}>
                    {partidaSelecionada.jogador2.name}
                  </Text>
                  <View style={styles.setsContainer}>
                    {placarEditado.jogador2.map((placar, index) => (
                      <TextInput
                        key={index}
                        style={styles.setInput}
                        value={placar}
                        onChangeText={(text) => {
                          const novo = [...placarEditado.jogador2];
                          novo[index] = text;
                          setPlacarEditado({ ...placarEditado, jogador2: novo });
                        }}
                        keyboardType="numeric"
                        maxLength={2}
                      />
                    ))}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={salvarEdicao}
              >
                <Text style={styles.saveButtonText}>Salvar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>    </View>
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
  listContent: {
    padding: 16,
  },
  partidaCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  partidaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  partidaData: {
    fontSize: 14,
    color: "#666",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusValidada: {
    backgroundColor: "#D1FAE5",
  },
  statusPendente: {
    backgroundColor: "#FEF3C7",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#065F46",
  },
  partidaJogadores: {
    marginBottom: 12,
  },
  jogadorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  jogadorNome: {
    fontSize: 16,
    color: "#333",
  },
  vencedor: {
    fontWeight: "700",
    color: "#1F2937",
  },
  placar: {
    fontSize: 18,
    fontWeight: "600",
    color: "#7D3CFF",
    textAlign: "center",
    marginVertical: 8,
  },
  partidaPontos: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    marginBottom: 12,
  },
  pontosText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  partidaActions: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  actionButtonText: {
    fontSize: 14,
    color: "#7D3CFF",
    fontWeight: "500",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalBody: {
    padding: 20,
  },
  jogadorLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 12,
  },
  setsContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  setInput: {
    width: 50,
    height: 50,
    borderWidth: 2,
    borderColor: "#7D3CFF",
    borderRadius: 8,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "600",
  },
  addSetButton: {
    width: 50,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
  saveButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: "#7D3CFF",
    alignItems: "center",
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
});
