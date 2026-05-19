// app/empresa/professor/sacar.tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AppHeader from "../../../components/AppHeader";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";
import { ProfessorPlanService } from "../../../services/ProfessorPlanService";

interface Saque {
  id: string;
  valor: number;
  status: "pendente" | "processando" | "concluido" | "cancelado";
  metodo: "stripe" | "pix" | "transferencia";
  data_solicitacao: string;
  data_processamento?: string;
}

export default function SacarScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saldoDisponivel, setSaldoDisponivel] = useState(0);
  const [saques, setSaques] = useState<Saque[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [valor, setValor] = useState("");
  const [metodo, setMetodo] = useState<"stripe" | "pix" | "transferencia">("pix");
  const [processando, setProcessando] = useState(false);

  useEffect(() => {
    carregarDados();
  }, []);

  async function carregarDados() {
    try {
      if (!user) return;

      // Carregar saldo
      const saldo = await ProfessorPlanService.getAvailableBalance(user.id);
      setSaldoDisponivel(saldo);

      // Carregar saques
      const saquesList = await ProfessorPlanService.getWithdrawals(user.id);
      setSaques(saquesList);
    } catch (error) {
      console.error("Erro ao carregar dados:", error);
      Alert.alert("Erro", "Não foi possível carregar os dados");
    } finally {
      setLoading(false);
    }
  }

  async function solicitarSaque() {
    try {
      if (!valor || parseFloat(valor) <= 0) {
        Alert.alert("Erro", "Digite um valor válido");
        return;
      }

      const valorSaque = parseFloat(valor);

      if (valorSaque < 20) {
        Alert.alert("Erro", "Saque mínimo é R$ 20,00");
        return;
      }

      if (valorSaque > saldoDisponivel) {
        Alert.alert("Erro", "Saldo insuficiente");
        return;
      }

      setProcessando(true);

      const novoSaque = await ProfessorPlanService.solicitarSaque(
        user!.id,
        valorSaque,
        metodo
      );

      setSaques([novoSaque, ...saques]);
      setSaldoDisponivel(saldoDisponivel - valorSaque);
      setModalVisible(false);
      setValor("");

      Alert.alert("Sucesso", "Saque solicitado com sucesso!");
    } catch (error: any) {
      console.error("Erro ao solicitar saque:", error);
      Alert.alert("Erro", error.message || "Não foi possível solicitar o saque");
    } finally {
      setProcessando(false);
    }
  }

  function formatarMoeda(valor: number) {
    return `R$ ${valor.toFixed(2).replace(".", ",")}`;
  }

  function formatarData(data: string) {
    try {
      return new Date(data).toLocaleDateString("pt-BR");
    } catch {
      return data;
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "pendente":
        return "#F59E0B";
      case "processando":
        return "#3B82F6";
      case "concluido":
        return "#10B981";
      case "cancelado":
        return "#EF4444";
      default:
        return "#6B7280";
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "pendente":
        return "Pendente";
      case "processando":
        return "Processando";
      case "concluido":
        return "Concluído";
      case "cancelado":
        return "Cancelado";
      default:
        return status;
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Sacar" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Sacar" showBack />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Card de Saldo */}
        <View style={styles.saldoCard}>
          <View style={styles.saldoHeader}>
            <Text style={styles.saldoLabel}>Saldo Disponível</Text>
            <Ionicons name="wallet" size={24} color="#FFF" />
          </View>
          <Text style={styles.saldoValor}>{formatarMoeda(saldoDisponivel)}</Text>
          <TouchableOpacity
            style={styles.sacarButton}
            onPress={() => setModalVisible(true)}
            disabled={saldoDisponivel < 20}
          >
            <Ionicons name="arrow-down" size={20} color="#FFF" />
            <Text style={styles.sacarButtonText}>Solicitar Saque</Text>
          </TouchableOpacity>
        </View>

        {/* Info */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={20} color="#3B82F6" />
          <Text style={styles.infoText}>
            Saque mínimo: R$ 20,00 • Processamento em até 2 dias úteis
          </Text>
        </View>

        {/* Histórico de Saques */}
        {saques.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Histórico de Saques</Text>
            {saques.map((saque) => (
              <View key={saque.id} style={styles.saqueCard}>
                <View style={styles.saqueLeft}>
                  <View
                    style={[
                      styles.saqueIcon,
                      { backgroundColor: `${getStatusColor(saque.status)}20` },
                    ]}
                  >
                    <Ionicons
                      name="arrow-down"
                      size={20}
                      color={getStatusColor(saque.status)}
                    />
                  </View>
                  <View style={styles.saqueInfo}>
                    <Text style={styles.saqueValor}>{formatarMoeda(saque.valor)}</Text>
                    <Text style={styles.saqueData}>{formatarData(saque.data_solicitacao)}</Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: `${getStatusColor(saque.status)}20` },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: getStatusColor(saque.status) },
                    ]}
                  >
                    {getStatusLabel(saque.status)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {saques.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyStateText}>Nenhum saque realizado</Text>
            <Text style={styles.emptyStateSubtext}>
              Solicite um saque para aparecer aqui
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Modal de Saque */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Solicitar Saque</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.label}>Valor (R$)</Text>
              <View style={styles.inputContainer}>
                <Text style={styles.currencyPrefix}>R$</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0.00"
                  value={valor}
                  onChangeText={setValor}
                  keyboardType="decimal-pad"
                  editable={!processando}
                />
              </View>

              <Text style={styles.helperText}>
                Disponível: {formatarMoeda(saldoDisponivel)}
              </Text>

              <Text style={styles.label}>Método de Saque</Text>
              <View style={styles.metodosContainer}>
                {[
                  { id: "pix", label: "PIX", icon: "swap-horizontal" },
                  { id: "transferencia", label: "Transferência", icon: "swap-horizontal" },
                  { id: "stripe", label: "Stripe", icon: "card" },
                ].map((m) => (
                  <TouchableOpacity
                    key={m.id}
                    style={[
                      styles.metodoButton,
                      metodo === m.id && styles.metodoButtonActive,
                    ]}
                    onPress={() => setMetodo(m.id as any)}
                    disabled={processando}
                  >
                    <Ionicons
                      name={m.icon as any}
                      size={20}
                      color={metodo === m.id ? "#FFF" : "#6B7280"}
                    />
                    <Text
                      style={[
                        styles.metodoText,
                        metodo === m.id && styles.metodoTextActive,
                      ]}
                    >
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={[
                  styles.confirmarButton,
                  (processando || parseFloat(valor || "0") < 20) &&
                    styles.confirmarButtonDisabled,
                ]}
                onPress={solicitarSaque}
                disabled={processando || parseFloat(valor || "0") < 20}
              >
                {processando ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <>
                    <Ionicons name="arrow-down" size={20} color="#FFF" />
                    <Text style={styles.confirmarButtonText}>Confirmar Saque</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  saldoCard: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  saldoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  saldoLabel: {
    fontSize: 14,
    color: "#E0D4FF",
    fontWeight: "500",
  },
  saldoValor: {
    fontSize: 32,
    fontWeight: "700",
    color: "#FFF",
    marginBottom: 16,
  },
  sacarButton: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  sacarButtonText: {
    color: "#FFF",
    fontWeight: "600",
    fontSize: 14,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#DBEAFE",
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: "#1E40AF",
    fontWeight: "500",
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  saqueCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  saqueLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  saqueIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  saqueInfo: {
    flex: 1,
  },
  saqueValor: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  saqueData: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
  },
  emptyStateSubtext: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalBody: {
    padding: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  currencyPrefix: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    marginRight: 4,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: "#1F2937",
  },
  helperText: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 16,
  },
  metodosContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  metodoButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
  },
  metodoButtonActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  metodoText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  metodoTextActive: {
    color: "#FFF",
  },
  confirmarButton: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  confirmarButtonDisabled: {
    backgroundColor: "#D1D5DB",
  },
  confirmarButtonText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
