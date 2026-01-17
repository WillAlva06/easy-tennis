import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import AppHeader from "@/components/AppHeader";

export default function AvaliarLojaScreen() {
  const { id } = useLocalSearchParams(); // ID da loja
  const { qr } = useLocalSearchParams(); // ID do QR validation
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [lojaNome, setLojaNome] = useState("");
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState("");
  const [podeAvaliar, setPodeAvaliar] = useState(false);
  const [mensagemErro, setMensagemErro] = useState("");

  useEffect(() => {
    verificarPermissao();
  }, []);

  async function verificarPermissao() {
    try {
      if (!user) {
        setMensagemErro("Você precisa estar logado");
        setLoading(false);
        return;
      }

      // Buscar nome da loja
      const { data: lojaData } = await supabase
        .from("profiles")
        .select("name, plan_type")
        .eq("id", id)
        .single();

      if (!lojaData) {
        setMensagemErro("Loja não encontrada");
        setLoading(false);
        return;
      }

      setLojaNome(lojaData.name);

      // Verificar se pode avaliar usando a função do banco
      const { data, error } = await supabase.rpc("pode_avaliar_loja", {
        p_usuario_id: user.id,
        p_loja_id: id,
        p_qr_validation_id: qr,
      });

      if (error) {
        setMensagemErro("Erro ao verificar permissões");
        setLoading(false);
        return;
      }

      if (!data) {
        setMensagemErro(
          "Você não pode avaliar esta loja. Certifique-se de que:\n\n" +
            "• Você é Premium\n" +
            "• A loja é Premium\n" +
            "• Você fez uma compra validada (QR Code)\n" +
            "• A compra foi feita nos últimos 7 dias\n" +
            "• Você ainda não avaliou esta compra"
        );
        setPodeAvaliar(false);
      } else {
        setPodeAvaliar(true);
      }
    } catch (error) {
      setMensagemErro("Erro ao carregar dados");
    } finally {
      setLoading(false);
    }
  }

  async function handleEnviarAvaliacao() {
    if (nota === 0) {
      Alert.alert("Atenção", "Por favor, selecione uma nota de 1 a 5 estrelas");
      return;
    }

    setSending(true);

    try {
      // Usar função do banco para criar avaliação
      const { data, error } = await supabase.rpc("criar_avaliacao", {
        p_usuario_id: user?.id,
        p_loja_id: id,
        p_qr_validation_id: qr,
        p_nota: nota,
        p_comentario: comentario.trim() || null,
      });

      if (error) throw error;

      const resultado = data as { success: boolean; error?: string };

      if (!resultado.success) {
        Alert.alert("Erro", resultado.error || "Não foi possível enviar a avaliação");
        return;
      }

      Alert.alert(
        "Sucesso! ⭐",
        "Sua avaliação foi enviada com sucesso!\n\nObrigado por ajudar outros jogadores!",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      Alert.alert("Erro", "Não foi possível enviar a avaliação");
    } finally {
      setSending(false);
    }
  }

  function renderStars() {
    return (
      <View style={styles.starsContainer}>
        {[1, 2, 3, 4, 5].map((star) => (
          <TouchableOpacity
            key={star}
            onPress={() => setNota(star)}
            style={styles.starButton}
          >
            <Ionicons
              name={star <= nota ? "star" : "star-outline"}
              size={48}
              color="#FFB800"
            />
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Avaliar Loja" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      </View>
    );
  }

  if (!podeAvaliar) {
    return (
      <View style={styles.container}>
        <AppHeader title="Avaliar Loja" showBack />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#EF4444" />
          <Text style={styles.errorTitle}>Não é possível avaliar</Text>
          <Text style={styles.errorMessage}>{mensagemErro}</Text>
          <TouchableOpacity
            style={styles.voltarButton}
            onPress={() => router.back()}
          >
            <Text style={styles.voltarButtonText}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Avaliar Loja" showBack />
      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        <View style={styles.header}>
          <Ionicons name="star" size={48} color="#FFB800" />
          <Text style={styles.title}>Como foi sua experiência?</Text>
          <Text style={styles.subtitle}>{lojaNome}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>
            Nota <Text style={styles.required}>*</Text>
          </Text>
          {renderStars()}
          {nota > 0 && (
            <Text style={styles.notaTexto}>
              {nota === 1 && "Muito ruim"}
              {nota === 2 && "Ruim"}
              {nota === 3 && "Regular"}
              {nota === 4 && "Bom"}
              {nota === 5 && "Excelente"}
            </Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Comentário (opcional)</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Conte mais sobre sua experiência..."
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={4}
            value={comentario}
            onChangeText={setComentario}
            maxLength={500}
          />
          <Text style={styles.charCount}>{comentario.length}/500</Text>
        </View>

        <TouchableOpacity
          style={[styles.enviarButton, sending && styles.enviarButtonDisabled]}
          onPress={handleEnviarAvaliacao}
          disabled={sending}
        >
          {sending ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={24} color="#FFF" />
              <Text style={styles.enviarButtonText}>Enviar Avaliação</Text>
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
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#6B7280",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 16,
  },
  errorMessage: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 12,
    lineHeight: 24,
  },
  voltarButton: {
    marginTop: 24,
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 12,
  },
  voltarButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  header: {
    alignItems: "center",
    marginBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 16,
  },
  subtitle: {
    fontSize: 18,
    color: "#6B7280",
    marginTop: 8,
  },
  section: {
    marginBottom: 32,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 12,
  },
  required: {
    color: "#EF4444",
  },
  starsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  starButton: {
    padding: 4,
  },
  notaTexto: {
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
    color: "#6D4AFF",
    marginTop: 12,
  },
  textArea: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: "#1F2937",
    minHeight: 120,
    textAlignVertical: "top",
  },
  charCount: {
    textAlign: "right",
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 4,
  },
  enviarButton: {
    backgroundColor: "#6D4AFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    marginTop: 8,
  },
  enviarButtonDisabled: {
    opacity: 0.6,
  },
  enviarButtonText: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "600",
  },
});
