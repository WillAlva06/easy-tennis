// app/empresa/loja/avaliacoes.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

interface Avaliacao {
  id: string;
  usuario_id: string;
  usuario_nome: string;
  nota: number;
  comentario: string | null;
  resposta: string | null;
  created_at: string;
  qr_validado: boolean;
}

type FilterType = "todas" | "5" | "4" | "3" | "2" | "1" | "sem_resposta";

export default function AvaliacoesScreen() {
  const router = useRouter();
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [avaliacoesFiltradas, setAvaliacoesFiltradas] = useState<Avaliacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("todas");
  const [showResponseModal, setShowResponseModal] = useState(false);
  const [selectedAvaliacao, setSelectedAvaliacao] = useState<Avaliacao | null>(null);
  const [resposta, setResposta] = useState("");
  const [sending, setSending] = useState(false);
  const [planType, setPlanType] = useState<string>("");

  const [stats, setStats] = useState({
    media: 0,
    total: 0,
    cinco: 0,
    quatro: 0,
    tres: 0,
    dois: 0,
    um: 0,
  });

  useEffect(() => {
    loadAvaliacoes();
  }, []);

  useEffect(() => {
    filterAvaliacoes();
  }, [filter, avaliacoes]);

  async function loadAvaliacoes() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      // Buscar plano da loja
      const { data: profile } = await supabase
        .from("profiles")
        .select("plan_type")
        .eq("id", user.id)
        .single();

      setPlanType(profile?.plan_type || "");

      // Buscar avaliações
      const { data, error } = await supabase
        .from("avaliacoes_lojas")
        .select(`
          *,
          usuario:profiles!avaliacoes_lojas_usuario_id_fkey(name)
        `)
        .eq("loja_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const avaliacoesFormatadas = (data || []).map((av: any) => ({
        id: av.id,
        usuario_id: av.usuario_id,
        usuario_nome: av.usuario?.name || "Usuário",
        nota: av.nota,
        comentario: av.comentario,
        resposta: av.resposta,
        created_at: av.created_at,
        qr_validado: av.qr_validado,
      }));

      setAvaliacoes(avaliacoesFormatadas);

      // Calcular estatísticas
      const total = avaliacoesFormatadas.length;
      const soma = avaliacoesFormatadas.reduce((acc, av) => acc + av.nota, 0);
      const media = total > 0 ? soma / total : 0;

      const cinco = avaliacoesFormatadas.filter(av => av.nota === 5).length;
      const quatro = avaliacoesFormatadas.filter(av => av.nota === 4).length;
      const tres = avaliacoesFormatadas.filter(av => av.nota === 3).length;
      const dois = avaliacoesFormatadas.filter(av => av.nota === 2).length;
      const um = avaliacoesFormatadas.filter(av => av.nota === 1).length;

      setStats({ media, total, cinco, quatro, tres, dois, um });

    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar as avaliações");
    } finally {
      setLoading(false);
    }
  }

  function filterAvaliacoes() {
    let filtered = [...avaliacoes];

    switch (filter) {
      case "5":
      case "4":
      case "3":
      case "2":
      case "1":
        filtered = filtered.filter(av => av.nota === parseInt(filter));
        break;
      case "sem_resposta":
        filtered = filtered.filter(av => !av.resposta);
        break;
      default:
        // todas
        break;
    }

    setAvaliacoesFiltradas(filtered);
  }

  function openResponseModal(avaliacao: Avaliacao) {
    if (planType !== "premium") {
      Alert.alert(
        "Recurso Premium",
        "Responder avaliações é exclusivo para lojas Premium.\n\nFaça upgrade para interagir com seus clientes!",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Ver Planos", onPress: () => router.push("/empresa/loja/dashboard") },
        ]
      );
      return;
    }

    setSelectedAvaliacao(avaliacao);
    setResposta(avaliacao.resposta || "");
    setShowResponseModal(true);
  }

  async function handleSendResponse() {
    if (!resposta.trim() || !selectedAvaliacao) return;

    setSending(true);

    try {
      const { error } = await supabase
        .from("avaliacoes_lojas")
        .update({ resposta: resposta.trim() })
        .eq("id", selectedAvaliacao.id);

      if (error) throw error;

      Alert.alert("Sucesso", "Resposta enviada!");
      setShowResponseModal(false);
      setSelectedAvaliacao(null);
      setResposta("");
      loadAvaliacoes();
    } catch (error) {
      Alert.alert("Erro", "Não foi possível enviar a resposta");
    } finally {
      setSending(false);
    }
  }

  function renderStars(nota: number) {
    return (
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Ionicons
            key={star}
            name={star <= nota ? "star" : "star-outline"}
            size={16}
            color="#FFB800"
          />
        ))}
      </View>
    );
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Hoje";
    if (diffDays === 1) return "Ontem";
    if (diffDays < 7) return `${diffDays} dias atrás`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} semanas atrás`;
    return `${Math.floor(diffDays / 30)} meses atrás`;
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6D4AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Avaliações" showBack />

      {/* Resumo */}
      <View style={styles.summary}>
        <View style={styles.summaryMain}>
          <Text style={styles.summaryRating}>{stats.media.toFixed(1)}</Text>
          <View style={styles.summaryStars}>
            {renderStars(Math.round(stats.media))}
          </View>
          <Text style={styles.summaryTotal}>{stats.total} avaliações</Text>
        </View>

        <View style={styles.summaryBars}>
          {[5, 4, 3, 2, 1].map((nota) => {
            const count = stats[nota === 5 ? "cinco" : nota === 4 ? "quatro" : nota === 3 ? "tres" : nota === 2 ? "dois" : "um"];
            const percentage = stats.total > 0 ? (count / stats.total) * 100 : 0;

            return (
              <View key={nota} style={styles.barRow}>
                <Text style={styles.barLabel}>{nota}</Text>
                <Ionicons name="star" size={12} color="#FFB800" />
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${percentage}%` }]} />
                </View>
                <Text style={styles.barCount}>{count}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Filtros */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}>
        <TouchableOpacity
          style={[styles.filterButton, filter === "todas" && styles.filterButtonActive]}
          onPress={() => setFilter("todas")}
        >
          <Text style={[styles.filterButtonText, filter === "todas" && styles.filterButtonTextActive]}>
            Todas ({stats.total})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, filter === "5" && styles.filterButtonActive]}
          onPress={() => setFilter("5")}
        >
          <Ionicons name="star" size={14} color={filter === "5" ? "#FFF" : "#FFB800"} />
          <Text style={[styles.filterButtonText, filter === "5" && styles.filterButtonTextActive]}>
            5 ({stats.cinco})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, filter === "4" && styles.filterButtonActive]}
          onPress={() => setFilter("4")}
        >
          <Ionicons name="star" size={14} color={filter === "4" ? "#FFF" : "#FFB800"} />
          <Text style={[styles.filterButtonText, filter === "4" && styles.filterButtonTextActive]}>
            4 ({stats.quatro})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterButton, filter === "sem_resposta" && styles.filterButtonActive]}
          onPress={() => setFilter("sem_resposta")}
        >
          <Text style={[styles.filterButtonText, filter === "sem_resposta" && styles.filterButtonTextActive]}>
            Sem Resposta
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Lista de Avaliações */}
      {avaliacoesFiltradas.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="chatbubbles-outline" size={80} color="#CCC" />
          <Text style={styles.emptyText}>Nenhuma avaliação encontrada</Text>
        </View>
      ) : (
        <FlatList
          data={avaliacoesFiltradas}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.avaliacaoCard}>
              <View style={styles.avaliacaoHeader}>
                <View>
                  <Text style={styles.avaliacaoNome}>{item.usuario_nome}</Text>
                  <Text style={styles.avaliacaoData}>{formatDate(item.created_at)}</Text>
                </View>
                {renderStars(item.nota)}
              </View>

              {item.comentario && (
                <Text style={styles.avaliacaoComentario}>{item.comentario}</Text>
              )}

              {item.qr_validado && (
                <View style={styles.validadoBadge}>
                  <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                  <Text style={styles.validadoText}>Compra Validada</Text>
                </View>
              )}

              {item.resposta ? (
                <View style={styles.respostaContainer}>
                  <View style={styles.respostaHeader}>
                    <Ionicons name="arrow-undo" size={16} color="#6D4AFF" />
                    <Text style={styles.respostaLabel}>Sua Resposta:</Text>
                  </View>
                  <Text style={styles.respostaText}>{item.resposta}</Text>
                  <TouchableOpacity
                    style={styles.editarButton}
                    onPress={() => openResponseModal(item)}
                  >
                    <Ionicons name="create-outline" size={16} color="#6D4AFF" />
                    <Text style={styles.editarButtonText}>Editar</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.responderButton}
                  onPress={() => openResponseModal(item)}
                >
                  <Ionicons name="chatbubble-outline" size={16} color="#6D4AFF" />
                  <Text style={styles.responderButtonText}>
                    {planType === "premium" ? "Responder" : "Responder (Premium)"}
                  </Text>
                  {planType !== "premium" && (
                    <Ionicons name="lock-closed" size={14} color="#9CA3AF" />
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}

      {/* Modal de Resposta */}
      <Modal visible={showResponseModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Responder Avaliação</Text>
              <TouchableOpacity onPress={() => setShowResponseModal(false)}>
                <Ionicons name="close" size={28} color="#666" />
              </TouchableOpacity>
            </View>

            {selectedAvaliacao && (
              <View style={styles.modalAvaliacao}>
                <View style={styles.modalAvaliacaoHeader}>
                  <Text style={styles.modalAvaliacaoNome}>{selectedAvaliacao.usuario_nome}</Text>
                  {renderStars(selectedAvaliacao.nota)}
                </View>
                {selectedAvaliacao.comentario && (
                  <Text style={styles.modalAvaliacaoComentario}>{selectedAvaliacao.comentario}</Text>
                )}
              </View>
            )}

            <Text style={styles.modalLabel}>Sua Resposta:</Text>
            <TextInput
              style={styles.modalInput}
              value={resposta}
              onChangeText={setResposta}
              placeholder="Escreva sua resposta..."
              multiline
              numberOfLines={4}
              maxLength={500}
            />

            <TouchableOpacity
              style={[styles.modalButton, sending && styles.modalButtonDisabled]}
              onPress={handleSendResponse}
              disabled={sending || !resposta.trim()}
            >
              {sending ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.modalButtonText}>Enviar Resposta</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    backgroundColor: "#F3F4F6",
  },
  summary: {
    backgroundColor: "#FFF",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  summaryMain: {
    alignItems: "center",
    marginBottom: 20,
  },
  summaryRating: {
    fontSize: 48,
    fontWeight: "700",
    color: "#1F2937",
  },
  summaryStars: {
    flexDirection: "row",
    gap: 4,
    marginVertical: 8,
  },
  summaryTotal: {
    fontSize: 14,
    color: "#6B7280",
  },
  summaryBars: {
    gap: 8,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  barLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
    width: 12,
  },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: "#F3F4F6",
    borderRadius: 4,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    backgroundColor: "#FFB800",
    borderRadius: 4,
  },
  barCount: {
    fontSize: 12,
    color: "#6B7280",
    width: 30,
    textAlign: "right",
  },
  filters: {
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    marginRight: 8,
    gap: 4,
  },
  filterButtonActive: {
    backgroundColor: "#6D4AFF",
  },
  filterButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  filterButtonTextActive: {
    color: "#FFF",
  },
  list: {
    padding: 16,
    gap: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
  },
  avaliacaoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  avaliacaoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  avaliacaoNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  avaliacaoData: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  stars: {
    flexDirection: "row",
    gap: 2,
  },
  avaliacaoComentario: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
    marginBottom: 12,
  },
  validadoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "#D1FAE5",
    borderRadius: 6,
    marginBottom: 12,
  },
  validadoText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#10B981",
  },
  respostaContainer: {
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#6D4AFF",
  },
  respostaHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  respostaLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  respostaText: {
    fontSize: 13,
    color: "#4B5563",
    lineHeight: 18,
    marginBottom: 8,
  },
  editarButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
  },
  editarButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  responderButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#6D4AFF",
  },
  responderButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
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
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalAvaliacao: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  modalAvaliacaoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  modalAvaliacaoNome: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
  },
  modalAvaliacaoComentario: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: "#1F2937",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    height: 120,
    textAlignVertical: "top",
    marginBottom: 20,
  },
  modalButton: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  modalButtonDisabled: {
    opacity: 0.5,
  },
  modalButtonText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
});
