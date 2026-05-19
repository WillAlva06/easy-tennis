// components/WelcomeEmpresaModal.tsx
// MODAL DE BOAS-VINDAS PARA EMPRESAS - CORRIGIDO
// - Não fecha automaticamente (só com botão)
// - Redireciona para tela de edição específica por tipo de empresa

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { supabase } from "../lib/supabase";

interface WelcomeEmpresaModalProps {
  userId: string;
}

export function WelcomeEmpresaModal({ userId }: WelcomeEmpresaModalProps) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tipoEmpresa, setTipoEmpresa] = useState<string | null>(null);

  useEffect(() => {
    checkFirstLogin();
  }, []);

  async function checkFirstLogin() {
    try {
      // Buscar se já viu o modal E qual o tipo de empresa
      const { data: profile } = await supabase
        .from("profiles")
        .select("viu_modal_boas_vindas, tipo_empresa")
        .eq("id", userId)
        .single();

      // Se ainda não viu, mostra o modal
      if (!profile?.viu_modal_boas_vindas) {
        setTipoEmpresa(profile?.tipo_empresa || null);
        setVisible(true);
      }
    } catch (error) {
      console.error("Erro ao verificar primeiro login:", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleCompletarPerfil() {
    // Marcar como visto
    await markAsViewed();
    setVisible(false);
    
    // ✅ NOVO: Redirecionar para tela específica por tipo de empresa
    switch (tipoEmpresa) {
      case "loja":
        router.push("/empresa/loja/editar-perfil" as any);
        break;
      case "academia":
        router.push("/empresa/academia/perfil" as any);
        break;
      case "professor":
        router.push("/empresa/professor/perfil" as any);
        break;
      case "servico":
        router.push("/empresa/servico/perfil" as any);
        break;
      default:
        router.push("/empresa/editar-perfil" as any);
        break;
    }
  }

  async function handleDepois() {
    // Marcar como visto
    await markAsViewed();
    setVisible(false);
    // Não redireciona - fica no dashboard
  }

  async function markAsViewed() {
    try {
      await supabase
        .from("profiles")
        .update({ viu_modal_boas_vindas: true })
        .eq("id", userId);
    } catch (error) {
      console.error("Erro ao marcar modal como visto:", error);
    }
  }

  if (loading || !visible) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {}} // ← Não fecha com botão voltar
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Ícone de Celebração */}
          <View style={styles.iconContainer}>
            <LinearGradient
              colors={["#667eea", "#764ba2"]}
              style={styles.iconGradient}
            >
              <Ionicons name="checkmark-circle" size={60} color="#FFF" />
            </LinearGradient>
          </View>

          {/* Título */}
          <Text style={styles.title}>🎉 Bem-vindo ao +Tennis!</Text>

          {/* Mensagem */}
          <Text style={styles.message}>
            Sua conta foi criada com sucesso! {"\n\n"}
            Para aproveitar ao máximo a plataforma e aparecer no mapa para os jogadores, complete seu perfil com endereço, telefone, fotos e outras informações importantes.
          </Text>

          {/* Destaque */}
          <View style={styles.highlightBox}>
            <Ionicons name="information-circle" size={20} color="#667eea" />
            <Text style={styles.highlightText}>
              Perfis completos recebem mais visibilidade!
            </Text>
          </View>

          {/* Botões */}
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleCompletarPerfil}
          >
            <LinearGradient
              colors={["#667eea", "#764ba2"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.buttonGradient}
            >
              <Ionicons name="create-outline" size={20} color="#FFF" />
              <Text style={styles.primaryButtonText}>Completar Perfil Agora</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleDepois}
          >
            <Text style={styles.secondaryButtonText}>Fazer Depois</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)", // ← Mais escuro
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 30,
    width: "100%",
    maxWidth: 400,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 12,
  },
  iconContainer: {
    marginBottom: 20,
  },
  iconGradient: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 15,
    textAlign: "center",
  },
  message: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 20,
  },
  highlightBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0EBFF",
    borderRadius: 12,
    padding: 16,
    gap: 10,
    marginBottom: 30,
    width: "100%",
  },
  highlightText: {
    flex: 1,
    fontSize: 14,
    color: "#667eea",
    fontWeight: "600",
    lineHeight: 20,
  },
  primaryButton: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 12,
    shadowColor: "#667eea",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFF",
  },
  secondaryButton: {
    paddingVertical: 12,
  },
  secondaryButtonText: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "600",
  },
});
