// app/torneio/[id]/inscricao.tsx
// Tela de inscrição em um torneio

import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { getCategoriaByElo } from "@/utils/eloCategory";
import BottomTabBar from '@/components/BottomTabBar';
// import { sendTournamentRegistrationEmail } from '@/services/emailService';

type Torneio = {
  id: string;
  nome: string;
  descricao: string;
  local: string;
  data_inicio: string;
  data_fim: string;
  tipo_inscricao: "livre" | "por_elo";
  categorias_aceitas: string[];
  inscricoes_abertas: boolean;
  status: string;
};

const CATEGORIAS = [
  { label: "Iniciante", value: "Iniciante" },
  { label: "Básico", value: "Básico" },
  { label: "Intermediário C", value: "Intermediário C" },
  { label: "Intermediário B", value: "Intermediário B" },
  { label: "Intermediário A", value: "Intermediário A" },
  { label: "Avançado", value: "Avançado" },
];

export default function TorneioInscricaoScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { user } = useAuth();

  const [torneio, setTorneio] = useState<Torneio | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [categoriaSelecionada, setCategoriaSelecionada] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [eloAtual, setEloAtual] = useState<number | null>(null);
  const [categoriaSugerida, setCategoriaSugerida] = useState("");
  const [jaInscrito, setJaInscrito] = useState(false);

  useEffect(() => {
    loadTorneio();
    loadEloAtual();
    checkInscricao();
  }, []);

  async function loadTorneio() {
    try {
      const { data, error } = await supabase
        .from("torneios")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;

      setTorneio(data);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os dados do torneio");
    } finally {
      setLoading(false);
    }
  }

  async function loadEloAtual() {
    if (!user?.id) return;

    try {
      // Buscar ELO mais recente
      const { data: eloData } = await supabase
        .from("elo_history")
        .select("elo_after")
        .eq("player_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (eloData) {
        setEloAtual(eloData.elo_after);
        setCategoriaSugerida(getCategoriaByElo(eloData.elo_after));
      } else {
        // Fallback: buscar do perfil
        const { data: profileData } = await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", user.id)
          .single();

        if (profileData) {
          setEloAtual(profileData.elo_rating);
          setCategoriaSugerida(getCategoriaByElo(profileData.elo_rating));
        }
      }
    } catch (error) {
    }
  }

  async function checkInscricao() {
    if (!user?.id) return;

    try {
      const { data } = await supabase
        .from("torneio_inscricoes")
        .select("id, status")
        .eq("torneio_id", id)
        .eq("atleta_id", user.id)
        .single();

      if (data) {
        setJaInscrito(true);
      }
    } catch (error) {
      // Sem inscrição ainda
    }
  }

  async function handleSubmit() {
    if (!categoriaSelecionada) {
      Alert.alert("Atenção", "Selecione uma categoria");
      return;
    }

    if (!user?.id) {
      Alert.alert("Erro", "Você precisa estar logado");
      return;
    }

    try {
      setSubmitting(true);

      // 📧 Buscar dados do perfil para enviar email
      const { data: profile } = await supabase
        .from("profiles")
        .select("nome, email")
        .eq("id", user.id)
        .single();

      const { error } = await supabase.from("torneio_inscricoes").insert({
        torneio_id: id,
        atleta_id: user.id,
        categoria_solicitada: categoriaSelecionada,
        elo_no_momento: eloAtual,
        observacoes: observacoes || null,
        status: "pendente",
      });

      if (error) throw error;

      // 📧 Email de confirmação pode ser enviado aqui quando a função estiver disponível

      Alert.alert(
        "✅ Inscrição Enviada!",
        "Sua inscrição foi enviada! Você receberá um email com os detalhes.",
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (error: any) {
      
      if (error.code === "23505") {
        Alert.alert("Atenção", "Você já está inscrito neste torneio");
      } else {
        Alert.alert("Erro", "Não foi possível enviar sua inscrição");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    return date.toLocaleDateString("pt-BR");
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      </View>
    );
  }

  if (!torneio) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color="#EF4444" />
          <Text style={styles.errorText}>Torneio não encontrado</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (!torneio.inscricoes_abertas) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="lock-closed" size={60} color="#F59E0B" />
          <Text style={styles.errorTitle}>Inscrições Encerradas</Text>
          <Text style={styles.errorText}>
            As inscrições para este torneio já foram encerradas
          </Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (jaInscrito) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="checkmark-circle" size={60} color="#10B981" />
          <Text style={styles.errorTitle}>Você já está inscrito!</Text>
          <Text style={styles.errorText}>
            Aguarde a aprovação do organizador
          </Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBackButton}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Inscrição</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Info do Torneio */}
        <View style={styles.section}>
          <Text style={styles.torneioNome}>{torneio.nome}</Text>
          
          <View style={styles.infoRow}>
            <Ionicons name="location" size={18} color="#6B7280" />
            <Text style={styles.infoText}>{torneio.local}</Text>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="calendar" size={18} color="#6B7280" />
            <Text style={styles.infoText}>
              {formatDate(torneio.data_inicio)}
              {torneio.data_fim && ` - ${formatDate(torneio.data_fim)}`}
            </Text>
          </View>

          {torneio.descricao && (
            <Text style={styles.descricao}>{torneio.descricao}</Text>
          )}
        </View>

        {/* Seu ELO Atual */}
        {eloAtual && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Seu ELO Atual</Text>
            <View style={styles.eloCard}>
              <View style={styles.eloRow}>
                <Text style={styles.eloLabel}>ELO:</Text>
                <Text style={styles.eloValue}>{eloAtual}</Text>
              </View>
              <View style={styles.eloRow}>
                <Text style={styles.eloLabel}>Categoria Sugerida:</Text>
                <Text style={styles.categoriaSugerida}>{categoriaSugerida}</Text>
              </View>
            </View>

            {torneio.tipo_inscricao === "por_elo" && (
              <View style={styles.alertBox}>
                <Ionicons name="information-circle" size={20} color="#3B82F6" />
                <Text style={styles.alertText}>
                  Este torneio usa inscrição por ELO. O organizador pode ajustar sua categoria.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Seleção de Categoria */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Categoria Desejada *</Text>
          <Dropdown
            style={styles.dropdown}
            placeholderStyle={styles.dropdownPlaceholder}
            selectedTextStyle={styles.dropdownSelectedText}
            data={CATEGORIAS.filter((cat) =>
              torneio.categorias_aceitas.includes(cat.value)
            )}
            labelField="label"
            valueField="value"
            placeholder="Selecione a categoria"
            value={categoriaSelecionada}
            onChange={(item) => setCategoriaSelecionada(item.value)}
          />
        </View>

        {/* Observações */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Observações (opcional)</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Alguma informação adicional para o organizador?"
            placeholderTextColor="#9CA3AF"
            value={observacoes}
            onChangeText={setObservacoes}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        {/* Botão de Inscrição */}
        <TouchableOpacity
          style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFF" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={24} color="#FFF" />
              <Text style={styles.submitButtonText}>Enviar Inscrição</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 60 : 20,
    paddingBottom: 16,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerBackButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  torneioNome: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#6B7280",
    marginLeft: 8,
  },
  descricao: {
    fontSize: 14,
    color: "#4B5563",
    marginTop: 12,
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 12,
  },
  eloCard: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  eloRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  eloLabel: {
    fontSize: 14,
    color: "#6B7280",
  },
  eloValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  categoriaSugerida: {
    fontSize: 16,
    fontWeight: "600",
    color: "#10B981",
  },
  alertBox: {
    flexDirection: "row",
    backgroundColor: "#EFF6FF",
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
  },
  alertText: {
    flex: 1,
    fontSize: 13,
    color: "#1E40AF",
    marginLeft: 8,
    lineHeight: 18,
  },
  dropdown: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    padding: 12,
    height: 50,
  },
  dropdownPlaceholder: {
    fontSize: 14,
    color: "#9CA3AF",
  },
  dropdownSelectedText: {
    fontSize: 14,
    color: "#1F2937",
  },
  textArea: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#1F2937",
    minHeight: 100,
  },
  submitButton: {
    backgroundColor: "#6D4AFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6B7280",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "600",
  },
});
