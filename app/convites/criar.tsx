// app/convites/criar.tsx
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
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
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";

interface Professor {
  id: string;
  name: string;
  avatar_url?: string;
  professor_especialidades?: string[];
  professor_preco_hora?: number;
}

export default function CriarConviteScreen() {
  const { professor_id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [professor, setProfessor] = useState<Professor | null>(null);
  const [isJogadorPremium, setIsJogadorPremium] = useState(false);

  // Campos do formulário
  const [dataAula, setDataAula] = useState("");
  const [horario, setHorario] = useState("");
  const [local, setLocal] = useState("");
  const [mensagem, setMensagem] = useState("");

  useEffect(() => {
    carregarDados();
  }, [professor_id]);

  async function carregarDados() {
    try {
      setLoading(true);

      // Verificar se jogador é Premium
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profileData } = await supabase
        .from("profiles")
        .select("plano_atual, empresa_tipo")
        .eq("id", user.id)
        .single();

      const isPremium =
        profileData?.empresa_tipo === "jogador" &&
        profileData?.plano_atual === "premium";

      setIsJogadorPremium(isPremium);

      if (!isPremium) {
        Alert.alert(
          "Recurso Premium",
          "Apenas jogadores Premium podem enviar convites",
          [{ text: "OK", onPress: () => router.back() }]
        );
        return;
      }

      // Carregar dados do professor
      if (professor_id) {
        const { data: profData, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", professor_id)
          .eq("empresa_tipo", "professor")
          .single();

        if (error) throw error;

        // Verificar se professor é Premium
        if (profData.plano_atual !== "premium") {
          Alert.alert(
            "Professor Básico",
            "Este professor possui plano Básico e não pode receber convites. Entre em contato via WhatsApp.",
            [{ text: "OK", onPress: () => router.back() }]
          );
          return;
        }

        setProfessor(profData);
      }
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar os dados");
    } finally {
      setLoading(false);
    }
  }

  async function enviarConvite() {
    if (!dataAula || !horario) {
      Alert.alert("Atenção", "Data e horário são obrigatórios");
      return;
    }

    if (!professor_id) {
      Alert.alert("Erro", "Professor não identificado");
      return;
    }

    try {
      setSending(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { error } = await supabase.from("convites_aula").insert({
        jogador_id: user.id,
        professor_id: professor_id as string,
        data_aula: dataAula,
        horario: horario,
        local: local.trim() || null,
        mensagem: mensagem.trim() || null,
        status: "pendente",
      });

      if (error) throw error;

      Alert.alert(
        "Convite Enviado!",
        "O professor receberá seu convite e poderá aceitar ou recusar.",
        [
          {
            text: "OK",
            onPress: () => router.push("/convites/meus" as any),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível enviar o convite");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Enviar Convite" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!isJogadorPremium || !professor) {
    return null;
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Enviar Convite de Aula"
        subtitle="Convide o professor para uma aula"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Card do Professor */}
        <View style={styles.professorCard}>
          <View style={styles.professorHeader}>
            {professor.avatar_url ? (
              <Image
                source={{ uri: professor.avatar_url }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={32} color="#9CA3AF" />
              </View>
            )}
            <View style={styles.professorInfo}>
              <Text style={styles.professorNome}>{professor.name}</Text>
              {professor.professor_preco_hora && (
                <Text style={styles.professorPreco}>
                  R$ {professor.professor_preco_hora.toFixed(2)}/hora
                </Text>
              )}
            </View>
          </View>
          {professor.professor_especialidades &&
            professor.professor_especialidades.length > 0 && (
              <View style={styles.especialidadesContainer}>
                {professor.professor_especialidades.slice(0, 3).map((esp, index) => (
                  <View key={index} style={styles.especialidadeChip}>
                    <Text style={styles.especialidadeText}>{esp}</Text>
                  </View>
                ))}
              </View>
            )}
        </View>

        {/* Formulário */}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Detalhes da Aula</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Data da Aula *</Text>
            <TextInput
              style={styles.input}
              placeholder="AAAA-MM-DD (ex: 2024-12-25)"
              value={dataAula}
              onChangeText={setDataAula}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Horário *</Text>
            <TextInput
              style={styles.input}
              placeholder="HH:MM (ex: 14:00)"
              value={horario}
              onChangeText={setHorario}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Local</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Quadra do Clube ABC"
              value={local}
              onChangeText={setLocal}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mensagem</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Conte um pouco sobre seu nível e objetivos..."
              value={mensagem}
              onChangeText={setMensagem}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Informações */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={24} color="#6D4AFF" />
          <Text style={styles.infoTexto}>
            O professor receberá seu convite e poderá aceitar ou recusar. Você
            será notificado da resposta.
          </Text>
        </View>

        {/* Botão Enviar */}
        <TouchableOpacity
          style={[styles.botaoEnviar, sending && styles.botaoEnviarDisabled]}
          onPress={enviarConvite}
          disabled={sending}
        >
          {sending ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Ionicons name="send" size={20} color="#FFF" />
              <Text style={styles.botaoEnviarText}>Enviar Convite</Text>
            </>
          )}
        </TouchableOpacity>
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
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  professorCard: {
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
  professorHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
  },
  professorInfo: {
    flex: 1,
  },
  professorNome: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  professorPreco: {
    fontSize: 16,
    fontWeight: "600",
    color: "#10B981",
  },
  especialidadesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  especialidadeChip: {
    backgroundColor: "#EEF2FF",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  especialidadeText: {
    fontSize: 12,
    color: "#6D4AFF",
    fontWeight: "500",
  },
  formCard: {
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
  formTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: "#111827",
  },
  textArea: {
    minHeight: 100,
    paddingTop: 12,
  },
  infoCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#EEF2FF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  infoTexto: {
    flex: 1,
    fontSize: 14,
    color: "#4338CA",
    lineHeight: 20,
  },
  botaoEnviar: {
    backgroundColor: "#6D4AFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 8,
  },
  botaoEnviarDisabled: {
    opacity: 0.6,
  },
  botaoEnviarText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
