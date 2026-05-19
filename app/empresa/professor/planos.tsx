// app/empresa/professor/planos.tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AppHeader from "../../../components/AppHeader";
import { useAuth } from "../../../context/AuthContext";
import { supabase } from "../../../lib/supabase";

interface Plano {
  id: string;
  professor_id: string;
  nome: string;
  descricao: string | null;
  aulas_por_mes: number;
  valor: number;
  tipo_cobranca: "creditos" | "fixo";
  ativo: boolean;
}

const TIPOS_COBRANCA = [
  {
    id: "creditos",
    label: "Créditos",
    descricao: "Paga apenas pelas aulas realizadas",
    icon: "card",
    cor: "#8B5CF6",
  },
  {
    id: "fixo",
    label: "Fixo Mensal",
    descricao: "Cobrança fixa todo mês",
    icon: "cash",
    cor: "#10B981",
  },
];

export default function PlanosScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalInfoVisible, setModalInfoVisible] = useState(false);
  const [editandoPlano, setEditandoPlano] = useState<Plano | null>(null);
  const [formData, setFormData] = useState({
    nome: "",
    descricao: "",
    aulas_por_mes: "",
    valor: "",
    tipo_cobranca: "creditos" as "creditos" | "fixo",
  });

  useEffect(() => {
    if (user) {
      carregarPlanos();
    } else {
      setLoading(false);
    }
  }, [user]);

  async function carregarPlanos() {
    try {
      if (!user) return;

      const { data, error } = await supabase
        .from("professor_planos")
        .select("*")
        .eq("professor_id", user.id)
        .order("id", { ascending: false });

      if (error && error.code !== "PGRST116") throw error;

      setPlanos(data || []);
    } catch (error) {
      console.error("Erro ao carregar planos:", error);
      Alert.alert("Erro", "Não foi possível carregar os planos");
    } finally {
      setLoading(false);
    }
  }

  async function salvarPlano() {
    try {
      if (!formData.nome.trim()) {
        Alert.alert("Erro", "Digite o nome do plano");
        return;
      }

      if (!formData.aulas_por_mes || parseInt(formData.aulas_por_mes) <= 0) {
        Alert.alert("Erro", "Digite uma quantidade válida de aulas");
        return;
      }

      if (!formData.valor || parseFloat(formData.valor) <= 0) {
        Alert.alert("Erro", "Digite um valor válido");
        return;
      }

      const planoData = {
        nome: formData.nome.trim(),
        descricao: formData.descricao.trim() || null,
        aulas_por_mes: parseInt(formData.aulas_por_mes),
        valor: parseFloat(formData.valor),
        tipo_cobranca: formData.tipo_cobranca,
        ativo: true,
      };

      if (editandoPlano) {
        // Atualizar plano existente
        const { error } = await supabase
          .from("professor_planos")
          .update(planoData)
          .eq("id", editandoPlano.id);

        if (error) throw error;

        setPlanos(
          planos.map((p) =>
            p.id === editandoPlano.id ? { ...p, ...planoData } : p
          )
        );
        Alert.alert("Sucesso", "Plano atualizado com sucesso!");
      } else {
        // Criar novo plano
        const { data: novoPlano, error } = await supabase
          .from("professor_planos")
          .insert([
            {
              professor_id: user!.id,
              ...planoData,
            },
          ])
          .select();

        if (error) throw error;

        if (novoPlano) {
          setPlanos([novoPlano[0], ...planos]);
          Alert.alert("Sucesso", "Plano criado com sucesso!");
        }
      }

      setModalVisible(false);
      setEditandoPlano(null);
      setFormData({
        nome: "",
        descricao: "",
        aulas_por_mes: "",
        valor: "",
        tipo_cobranca: "creditos",
      });
    } catch (error) {
      console.error("Erro ao salvar plano:", error);
      Alert.alert("Erro", "Não foi possível salvar o plano");
    }
  }

  async function deletarPlano(planoId: string) {
    Alert.alert("Deletar Plano", "Deseja realmente deletar este plano?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Deletar",
        style: "destructive",
        onPress: async () => {
          try {
            const { error } = await supabase
              .from("professor_planos")
              .delete()
              .eq("id", planoId);

            if (error) throw error;

            setPlanos(planos.filter((p) => p.id !== planoId));
            Alert.alert("Sucesso", "Plano deletado com sucesso!");
          } catch (error) {
            console.error("Erro ao deletar plano:", error);
            Alert.alert("Erro", "Não foi possível deletar o plano");
          }
        },
      },
    ]);
  }

  function abrirModalCriacao() {
    setEditandoPlano(null);
    setFormData({
      nome: "",
      descricao: "",
      aulas_por_mes: "",
      valor: "",
      tipo_cobranca: "creditos",
    });
    setModalVisible(true);
  }

  function abrirModalEdicao(plano: Plano) {
    setEditandoPlano(plano);
    setFormData({
      nome: plano.nome,
      descricao: plano.descricao || "",
      aulas_por_mes: plano.aulas_por_mes.toString(),
      valor: plano.valor.toString(),
      tipo_cobranca: plano.tipo_cobranca,
    });
    setModalVisible(true);
  }

  function formatarMoeda(valor: number) {
    return `R$ ${valor.toFixed(2).replace(".", ",")}`;
  }

  function obterTipoCobrancaInfo(tipo: "creditos" | "fixo") {
    return TIPOS_COBRANCA.find((t) => t.id === tipo);
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meus Planos" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Meus Planos" showBack />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Card Informativo */}
        <TouchableOpacity
          style={styles.infoCard}
          onPress={() => setModalInfoVisible(true)}
        >
          <Ionicons name="help-circle" size={20} color="#6D4AFF" />
          <View style={{ flex: 1 }}>
            <Text style={styles.infoTitle}>Qual modelo escolher?</Text>
            <Text style={styles.infoText}>
              Toque para entender Créditos vs Fixo Mensal
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#6D4AFF" />
        </TouchableOpacity>

        {planos.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="layers-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyText}>Nenhum plano criado ainda</Text>
            <Text style={styles.emptySubtext}>
              Toque no botão + para criar seu primeiro plano
            </Text>
          </View>
        ) : (
          <View style={styles.planosContainer}>
            {planos.map((plano) => {
              const tipoInfo = obterTipoCobrancaInfo(plano.tipo_cobranca);
              return (
                <View key={plano.id} style={styles.planoCard}>
                  <View style={styles.planoContent}>
                    <View style={styles.planoHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.planoNome}>{plano.nome}</Text>
                        {plano.descricao && (
                          <Text style={styles.planoDescricao}>
                            {plano.descricao}
                          </Text>
                        )}
                      </View>
                      <View style={styles.planoActions}>
                        <TouchableOpacity
                          style={styles.editBtn}
                          onPress={() => abrirModalEdicao(plano)}
                        >
                          <Ionicons name="pencil" size={18} color="#6D4AFF" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.deleteBtn}
                          onPress={() => deletarPlano(plano.id)}
                        >
                          <Ionicons name="trash" size={18} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.planoDetails}>
                      <View style={styles.detailItem}>
                        <Ionicons name="calendar" size={16} color="#6D4AFF" />
                        <View style={styles.detailText}>
                          <Text style={styles.detailLabel}>Aulas por Mês</Text>
                          <Text style={styles.detailValue}>
                            {plano.aulas_por_mes}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.detailItem}>
                        <Ionicons name="cash" size={16} color="#6D4AFF" />
                        <View style={styles.detailText}>
                          <Text style={styles.detailLabel}>Valor Total</Text>
                          <Text style={styles.detailValue}>
                            {formatarMoeda(plano.valor)}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.detailItem}>
                        <Ionicons name="calculator" size={16} color="#6D4AFF" />
                        <View style={styles.detailText}>
                          <Text style={styles.detailLabel}>Valor por Aula</Text>
                          <Text style={styles.detailValue}>
                            {formatarMoeda(plano.valor / plano.aulas_por_mes)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Botão Flutuante */}
      <TouchableOpacity style={styles.fab} onPress={abrirModalCriacao}>
        <Ionicons name="add" size={32} color="#FFF" />
      </TouchableOpacity>

      {/* Modal de Informações sobre Tipos de Cobrança */}
      <Modal
        visible={modalInfoVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalInfoVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Modelos de Cobrança</Text>
              <TouchableOpacity onPress={() => setModalInfoVisible(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Créditos */}
              <View style={styles.tipoExplicacao}>
                <View
                  style={[
                    styles.tipoExplicacaoHeader,
                    { backgroundColor: "#8B5CF620" },
                  ]}
                >
                  <Ionicons name="card" size={24} color="#8B5CF6" />
                  <Text style={[styles.tipoExplicacaoTitle, { color: "#8B5CF6" }]}>
                    Modelo de Créditos
                  </Text>
                </View>
                <Text style={styles.tipoExplicacaoDesc}>
                  O aluno paga apenas pelas aulas que realmente faz. Aulas não
                  realizadas viram reposições para o próximo mês.
                </Text>
                <View style={styles.exemploBox}>
                  <Text style={styles.exemploTitle}>📌 Exemplo:</Text>
                  <Text style={styles.exemploTexto}>
                    • Plano: 8 aulas por R$ 210 (R$ 26,25/aula){"\n"}
                    • Aulas realizadas: 6{"\n"}
                    • Reposições geradas: 2{"\n"}
                    • Valor a pagar: R$ 157,50
                  </Text>
                </View>
                <Text style={styles.idealpara}>
                  ✅ Ideal para: Quadras disputadas, cancelamentos frequentes
                </Text>
              </View>

              {/* Fixo */}
              <View style={styles.tipoExplicacao}>
                <View
                  style={[
                    styles.tipoExplicacaoHeader,
                    { backgroundColor: "#10B98120" },
                  ]}
                >
                  <Ionicons name="cash" size={24} color="#10B981" />
                  <Text style={[styles.tipoExplicacaoTitle, { color: "#10B981" }]}>
                    Modelo Fixo Mensal
                  </Text>
                </View>
                <Text style={styles.tipoExplicacaoDesc}>
                  O aluno paga um valor fixo todo mês, independente de quantas
                  aulas fez. Simples e previsível.
                </Text>
                <View style={styles.exemploBox}>
                  <Text style={styles.exemploTitle}>📌 Exemplo:</Text>
                  <Text style={styles.exemploTexto}>
                    • Plano: R$ 200/mês{"\n"}
                    • Aulas realizadas: 4, 6 ou 8{"\n"}
                    • Valor a pagar: R$ 200 (sempre igual)
                  </Text>
                </View>
                <Text style={styles.idealpara}>
                  ✅ Ideal para: Agenda fixa, alunos comprometidos
                </Text>
              </View>

              <TouchableOpacity
                style={styles.fecharBtn}
                onPress={() => setModalInfoVisible(false)}
              >
                <Text style={styles.fecharBtnText}>Entendi</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal de Criação/Edição */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editandoPlano ? "Editar Plano" : "Criar Novo Plano"}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <Text style={styles.label}>Nome do Plano</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Plano Básico, Plano Mensal..."
                value={formData.nome}
                onChangeText={(text) =>
                  setFormData({ ...formData, nome: text })
                }
              />

              <Text style={styles.label}>Descrição (opcional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Aulas de tênis em grupo"
                value={formData.descricao}
                onChangeText={(text) =>
                  setFormData({ ...formData, descricao: text })
                }
              />

              <Text style={styles.label}>Aulas por Mês</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 4"
                value={formData.aulas_por_mes}
                onChangeText={(text) =>
                  setFormData({ ...formData, aulas_por_mes: text })
                }
                keyboardType="number-pad"
              />

              <Text style={styles.label}>Valor Total (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 400.00"
                value={formData.valor}
                onChangeText={(text) =>
                  setFormData({ ...formData, valor: text })
                }
                keyboardType="decimal-pad"
              />

              {formData.aulas_por_mes && formData.valor && (
                <View style={styles.precoCalculado}>
                  <Text style={styles.precoCalculadoLabel}>Valor por Aula:</Text>
                  <Text style={styles.precoCalculadoValor}>
                    {formatarMoeda(
                      parseFloat(formData.valor) /
                        parseInt(formData.aulas_por_mes)
                    )}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.salvarButton}
                onPress={salvarPlano}
              >
                <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                <Text style={styles.salvarButtonText}>
                  {editandoPlano ? "Atualizar Plano" : "Criar Plano"}
                </Text>
              </TouchableOpacity>
            </ScrollView>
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
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3E8FF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#6D4AFF",
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6D4AFF",
    marginBottom: 2,
  },
  infoText: {
    fontSize: 12,
    color: "#7C3AED",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 8,
    textAlign: "center",
  },
  planosContainer: {
    gap: 12,
    paddingBottom: 80,
  },
  planoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  planoContent: {
    padding: 16,
  },
  planoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  planoNome: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    flex: 1,
  },
  planoDescricao: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
  },
  planoActions: {
    flexDirection: "row",
    gap: 8,
  },
  editBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#F3E8FF",
    justifyContent: "center",
    alignItems: "center",
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
  },
  tipoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    marginBottom: 12,
    alignSelf: "flex-start",
  },
  tipoBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  planoDetails: {
    gap: 12,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
  },
  detailText: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#6D4AFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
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
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalBody: {
    padding: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#1F2937",
  },
  tipoContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  tipoButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
  },
  tipoButtonActive: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  tipoButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  tipoButtonTextActive: {
    color: "#FFF",
  },
  precoCalculado: {
    backgroundColor: "#F0F4FF",
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  precoCalculadoLabel: {
    fontSize: 13,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  precoCalculadoValor: {
    fontSize: 16,
    color: "#6D4AFF",
    fontWeight: "700",
  },
  salvarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    borderRadius: 8,
    paddingVertical: 14,
    marginTop: 24,
    marginBottom: 20,
  },
  salvarButtonText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 15,
  },
  tipoExplicacao: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  tipoExplicacaoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  tipoExplicacaoTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  tipoExplicacaoDesc: {
    fontSize: 13,
    color: "#4B5563",
    lineHeight: 20,
    marginBottom: 12,
  },
  exemploBox: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#6D4AFF",
  },
  exemploTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 6,
  },
  exemploTexto: {
    fontSize: 12,
    color: "#6B7280",
    lineHeight: 18,
  },
  idealpara: {
    fontSize: 12,
    color: "#059669",
    fontWeight: "600",
  },
  fecharBtn: {
    backgroundColor: "#6D4AFF",
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 16,
    marginBottom: 20,
  },
  fecharBtnText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 15,
  },
});
