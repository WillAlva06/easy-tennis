// app/empresa/academia/planos.tsx
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

interface Plano {
  id: string;
  nome: string;
  tipo: string; // mensal, trimestral, semestral, anual, avulso
  descricao: string;
  valor: number;
  aulas_por_semana?: number;
  duracao_meses?: number; // duração em meses
  ativo: boolean;
}

export default function PlanosValoresScreen() {
  const [loading, setLoading] = useState(true);
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);

  // Campos do formulário
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState("mensal");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [aulasPorSemana, setAulasPorSemana] = useState("");
  const [duracaoAula, setDuracaoAula] = useState("60");
  const [ativo, setAtivo] = useState(true);

  useEffect(() => {
    carregarPlanos();
  }, []);

  async function carregarPlanos() {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      const { data, error } = await supabase
        .from("planos")
        .select("*")
        .eq("empresa_id", user.id)
        .order("tipo, valor");

      if (error) throw error;

      setPlanos(data || []);
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar os planos");
    } finally {
      setLoading(false);
    }
  }

  function abrirModal(plano?: Plano) {
    if (plano) {
      // Modo edição
      setEditando(plano.id);
      setNome(plano.nome);
      setTipo(plano.tipo);
      setDescricao(plano.descricao || "");
      setValor(String(plano.valor));
      setAulasPorSemana(plano.aulas_por_semana ? String(plano.aulas_por_semana) : "");
      // duracao_meses é calculado automaticamente pelo tipo
      setAtivo(plano.ativo);
    } else {
      // Modo criação
      setEditando(null);
      setNome("");
      setTipo("mensal");
      setDescricao("");
      setValor("");
      setAulasPorSemana("");
      setDuracaoAula("60");
      setAtivo(true);
    }
    setModalVisible(true);
  }

  function fecharModal() {
    setModalVisible(false);
    setEditando(null);
  }

  async function handleSalvar() {
    if (!nome.trim()) {
      Alert.alert("Erro", "Digite o nome do plano");
      return;
    }

    if (!valor || Number(valor) <= 0) {
      Alert.alert("Erro", "Digite um valor válido");
      return;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }

      const dadosPlano = {
        empresa_id: user.id,
        nome: nome.trim(),
        tipo,
        descricao: descricao.trim() || null,
        valor: Number(valor),
        aulas_por_semana: aulasPorSemana ? Number(aulasPorSemana) : null,
        duracao_meses: tipo === 'mensal' ? 1 : tipo === 'trimestral' ? 3 : tipo === 'semestral' ? 6 : tipo === 'anual' ? 12 : null,
        ativo,
      };

      if (editando) {
        // Atualizar
        const { error } = await supabase
          .from("planos")
          .update(dadosPlano)
          .eq("id", editando);

        if (error) throw error;
        Alert.alert("Sucesso", "Plano atualizado!");
      } else {
        // Criar
        const { error } = await supabase.from("planos").insert([dadosPlano]);

        if (error) throw error;
        Alert.alert("Sucesso", "Plano cadastrado!");
      }

      fecharModal();
      carregarPlanos();
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível salvar o plano");
    }
  }

  async function handleExcluir(id: string) {
    Alert.alert(
      "Confirmar exclusão",
      "Tem certeza que deseja excluir este plano?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("planos")
                .delete()
                .eq("id", id);

              if (error) throw error;

              Alert.alert("Sucesso", "Plano excluído!");
              carregarPlanos();
            } catch (error: any) {
              Alert.alert("Erro", "Não foi possível excluir o plano");
            }
          },
        },
      ]
    );
  }

  async function toggleAtivo(plano: Plano) {
    try {
      const { error } = await supabase
        .from("planos")
        .update({ ativo: !plano.ativo })
        .eq("id", plano.id);

      if (error) throw error;

      carregarPlanos();
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível atualizar o status");
    }
  }

  function getTipoLabel(tipo: string) {
    const labels: { [key: string]: string } = {
      avulso: "Aula Avulsa",
      mensal: "Mensal",
      trimestral: "Trimestral",
      semestral: "Semestral",
      anual: "Anual",
    };
    return labels[tipo] || tipo;
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Planos e Valores" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Planos e Valores"
        subtitle="Configure seus planos de aulas"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {planos.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="pricetag-outline" size={64} color="#CCC" />
            <Text style={styles.emptyText}>Nenhum plano cadastrado</Text>
            <Text style={styles.emptySubtext}>
              Crie planos de aulas para seus alunos
            </Text>
          </View>
        ) : (
          planos.map((plano) => (
            <View
              key={plano.id}
              style={[
                styles.planoCard,
                !plano.ativo && styles.planoInativo,
              ]}
            >
              <View style={styles.planoHeader}>
                <View style={styles.planoInfo}>
                  <Text style={styles.planoNome}>{plano.nome}</Text>
                  <View style={styles.tag}>
                    <Text style={styles.tagText}>{getTipoLabel(plano.tipo)}</Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={[
                    styles.statusBadge,
                    plano.ativo ? styles.statusAtivo : styles.statusInativo,
                  ]}
                  onPress={() => toggleAtivo(plano)}
                >
                  <Text
                    style={[
                      styles.statusText,
                      plano.ativo
                        ? styles.statusAtivoText
                        : styles.statusInativoText,
                    ]}
                  >
                    {plano.ativo ? "Ativo" : "Inativo"}
                  </Text>
                </TouchableOpacity>
              </View>

              {plano.descricao && (
                <Text style={styles.planoDescricao}>{plano.descricao}</Text>
              )}

              {(plano.aulas_por_semana || plano.duracao_meses) && (
                <View style={styles.planoDetalhes}>
                  {plano.aulas_por_semana && (
                    <View style={styles.detalheItem}>
                      <Ionicons name="calendar-outline" size={16} color="#6B7280" />
                      <Text style={styles.detalheText}>
                        {plano.aulas_por_semana}x por semana
                      </Text>
                    </View>
                  )}
                  {plano.duracao_meses && (
                    <View style={styles.detalheItem}>
                      <Ionicons name="time-outline" size={16} color="#6B7280" />
                      <Text style={styles.detalheText}>
                        {plano.duracao_meses} {plano.duracao_meses === 1 ? 'mês' : 'meses'}
                      </Text>
                    </View>
                  )}
                </View>
              )}

              <View style={styles.planoFooter}>
                <Text style={styles.preco}>R$ {plano.valor.toFixed(2)}</Text>
                <View style={styles.acoes}>
                  <TouchableOpacity
                    style={styles.botaoAcao}
                    onPress={() => abrirModal(plano)}
                  >
                    <Ionicons name="pencil" size={18} color="#6D4AFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.botaoAcao}
                    onPress={() => handleExcluir(plano.id)}
                  >
                    <Ionicons name="trash" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Botão Adicionar */}
      <TouchableOpacity
        style={styles.fabButton}
        onPress={() => abrirModal()}
      >
        <Ionicons name="add" size={28} color="#FFF" />
      </TouchableOpacity>

      {/* Modal de Cadastro/Edição */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={fecharModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editando ? "Editar Plano" : "Novo Plano"}
              </Text>
              <TouchableOpacity onPress={fecharModal}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm}>
              <Text style={styles.label}>Nome do Plano *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Plano Mensal - 2x por semana"
                value={nome}
                onChangeText={setNome}
                maxLength={100}
              />

              <Text style={styles.label}>Tipo de Plano *</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={tipo}
                  onValueChange={setTipo}
                  style={styles.picker}
                >
                  <Picker.Item label="Aula Avulsa" value="avulso" />
                  <Picker.Item label="Mensal" value="mensal" />
                  <Picker.Item label="Trimestral" value="trimestral" />
                  <Picker.Item label="Semestral" value="semestral" />
                  <Picker.Item label="Anual" value="anual" />
                </Picker>
              </View>

              <Text style={styles.label}>Descrição</Text>
              <TextInput
                style={[styles.input, styles.inputMultiline]}
                placeholder="Descreva o que está incluso no plano..."
                value={descricao}
                onChangeText={setDescricao}
                multiline
                numberOfLines={3}
                maxLength={200}
              />

              <Text style={styles.label}>Valor (R$) *</Text>
              <TextInput
                style={styles.input}
                placeholder="300.00"
                value={valor}
                onChangeText={setValor}
                keyboardType="decimal-pad"
                maxLength={10}
              />

              <Text style={styles.label}>Aulas por Semana</Text>
              <TextInput
                style={styles.input}
                placeholder="2"
                value={aulasPorSemana}
                onChangeText={setAulasPorSemana}
                keyboardType="number-pad"
                maxLength={2}
              />

              <Text style={styles.label}>Duração da Aula (minutos)</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={duracaoAula}
                  onValueChange={setDuracaoAula}
                  style={styles.picker}
                >
                  <Picker.Item label="30 minutos" value="30" />
                  <Picker.Item label="45 minutos" value="45" />
                  <Picker.Item label="60 minutos" value="60" />
                  <Picker.Item label="90 minutos" value="90" />
                  <Picker.Item label="120 minutos" value="120" />
                </Picker>
              </View>

              <TouchableOpacity
                style={styles.checkbox}
                onPress={() => setAtivo(!ativo)}
              >
                <Ionicons
                  name={ativo ? "checkbox" : "square-outline"}
                  size={24}
                  color="#6D4AFF"
                />
                <Text style={styles.checkboxLabel}>Plano Ativo</Text>
              </TouchableOpacity>
            </ScrollView>

            <TouchableOpacity
              style={styles.botaoSalvar}
              onPress={handleSalvar}
            >
              <Text style={styles.botaoSalvarText}>
                {editando ? "Atualizar" : "Cadastrar"}
              </Text>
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
    backgroundColor: "#F5F6FA",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 80,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#666",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#999",
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 40,
  },
  planoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  planoInativo: {
    opacity: 0.6,
  },
  planoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  planoInfo: {
    flex: 1,
  },
  planoNome: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 6,
  },
  tag: {
    alignSelf: "flex-start",
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 12,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusAtivo: {
    backgroundColor: "#D1FAE5",
  },
  statusInativo: {
    backgroundColor: "#FEE2E2",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  statusAtivoText: {
    color: "#059669",
  },
  statusInativoText: {
    color: "#DC2626",
  },
  planoDescricao: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 12,
    lineHeight: 20,
  },
  planoDetalhes: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 12,
  },
  detalheItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  detalheText: {
    fontSize: 13,
    color: "#6B7280",
  },
  planoFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  preco: {
    fontSize: 20,
    fontWeight: "700",
    color: "#10B981",
  },
  acoes: {
    flexDirection: "row",
    gap: 8,
  },
  botaoAcao: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  fabButton: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#6D4AFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalForm: {
    padding: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1A1A1A",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 16,
  },
  inputMultiline: {
    height: 80,
    textAlignVertical: "top",
  },
  pickerContainer: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 16,
    overflow: "hidden",
  },
  picker: {
    height: 50,
  },
  checkbox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  checkboxLabel: {
    fontSize: 16,
    color: "#1F2937",
  },
  botaoSalvar: {
    backgroundColor: "#6D4AFF",
    marginHorizontal: 20,
    marginVertical: 20,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  botaoSalvarText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
});
