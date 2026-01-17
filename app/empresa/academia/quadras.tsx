// app/empresa/academia/quadras.tsx - VERSÃO MELHORADA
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
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";

interface Quadra {
  id: string;
  nome: string;
  tipo: string;
  coberta: boolean;
  iluminacao: boolean;
  preco_hora: number | null;
  adicional_noturno: number | null;
  ativa: boolean;
  horarios_funcionamento?: {
    [key: string]: { inicio: string; fim: string };
  };
}

export default function CadastrarQuadrasScreen() {
  const [loading, setLoading] = useState(true);
  const [quadras, setQuadras] = useState<Quadra[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);

  // Campos do formulário
  const [nome, setNome] = useState("");
  const [tipoSuperficie, setTipoSuperficie] = useState("saibro");
  const [coberta, setCoberta] = useState(false);
  const [precoHora, setPrecoHora] = useState("");
  const [adicionalNoturno, setAdicionalNoturno] = useState("");
  const [ativa, setAtiva] = useState(true);
  const [horariosFuncionamento, setHorariosFuncionamento] = useState<{
    [key: string]: string[];
  }>({
    segunda: [],
    terca: [],
    quarta: [],
    quinta: [],
    sexta: [],
    sabado: [],
    domingo: [],
  });

  useEffect(() => {
    carregarQuadras();
  }, []);

  async function carregarQuadras() {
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
        .from("quadras")
        .select("*")
        .eq("academia_id", user.id)
        .order("nome");

      if (error) throw error;

      setQuadras(data || []);
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar as quadras");
    } finally {
      setLoading(false);
    }
  }

  function abrirModal(quadra?: Quadra) {
    if (quadra) {
      // Modo edição
      setEditando(quadra.id);
      setNome(quadra.nome);
      setTipoSuperficie(quadra.tipo);
      setCoberta(quadra.coberta);
      setPrecoHora(formatarMoeda(quadra.preco_hora || 0));
      setAdicionalNoturno(formatarMoeda(quadra.adicional_noturno || 0));
      setAtiva(quadra.ativa);
      // Carregar horários de funcionamento
      if (quadra.horarios_funcionamento) {
        const horariosConvertidos: { [key: string]: string[] } = {};
        Object.keys(quadra.horarios_funcionamento).forEach((dia) => {
          const { inicio, fim } = quadra.horarios_funcionamento![dia];
          horariosConvertidos[dia] = gerarHorariosEntre(inicio, fim);
        });
        setHorariosFuncionamento(horariosConvertidos);
      } else {
        resetarHorarios();
      }
    } else {
      // Modo criação
      setEditando(null);
      setNome("");
      setTipoSuperficie("saibro");
      setCoberta(false);
      setPrecoHora("");
      setAdicionalNoturno("");
      setAtiva(true);
      resetarHorarios();
    }
    setModalVisible(true);
  }

  function fecharModal() {
    setModalVisible(false);
    setEditando(null);
  }

  // Funções auxiliares para horários
  function resetarHorarios() {
    setHorariosFuncionamento({
      segunda: [],
      terca: [],
      quarta: [],
      quinta: [],
      sexta: [],
      sabado: [],
      domingo: [],
    });
  }

  function gerarHorariosEntre(inicio: string, fim: string): string[] {
    const horarios: string[] = [];
    const [horaInicio] = inicio.split(":").map(Number);
    const [horaFim] = fim.split(":").map(Number);
    
    for (let h = horaInicio; h <= horaFim; h++) {
      horarios.push(`${String(h).padStart(2, "0")}:00`);
    }
    return horarios;
  }

  function toggleHorario(dia: string, horario: string) {
    setHorariosFuncionamento((prev) => {
      const horariosAtuais = prev[dia] || [];
      const existe = horariosAtuais.includes(horario);
      
      return {
        ...prev,
        [dia]: existe
          ? horariosAtuais.filter((h) => h !== horario)
          : [...horariosAtuais, horario].sort(),
      };
    });
  }

  function selecionarTodosHorarios(dia: string) {
    const todosHorarios: string[] = [];
    for (let h = 6; h <= 23; h++) {
      todosHorarios.push(`${String(h).padStart(2, "0")}:00`);
    }
    setHorariosFuncionamento((prev) => ({ ...prev, [dia]: todosHorarios }));
  }

  function limparHorarios(dia: string) {
    setHorariosFuncionamento((prev) => ({ ...prev, [dia]: [] }));
  }

  function converterHorariosParaIntervalo(horarios: string[]): { inicio: string; fim: string } | null {
    if (horarios.length === 0) return null;
    const sorted = [...horarios].sort();
    return {
      inicio: sorted[0],
      fim: sorted[sorted.length - 1],
    };
  }

  // Formatar valor para moeda brasileira (R$ 100,00)
  function formatarMoeda(valor: number): string {
    return valor.toFixed(2).replace(".", ",");
  }

  // Converter moeda brasileira para número (R$ 100,00 → 100.00)
  function converterMoedaParaNumero(valor: string): number {
    const limpo = valor.replace(/[^\d,]/g, ""); // Remove tudo exceto dígitos e vírgula
    const comPonto = limpo.replace(",", "."); // Troca vírgula por ponto
    return parseFloat(comPonto) || 0;
  }

  // Aplicar máscara de moeda enquanto digita
  function aplicarMascaraMoeda(texto: string): string {
    // Remove tudo exceto dígitos
    const numeros = texto.replace(/\D/g, "");
    
    if (!numeros) return "";
    
    // Converte para número e divide por 100 para ter centavos
    const valor = parseInt(numeros) / 100;
    
    // Formata com 2 casas decimais e vírgula
    return valor.toFixed(2).replace(".", ",");
  }

  async function handleSalvar() {
    if (!nome.trim()) {
      Alert.alert("Erro", "Digite o nome da quadra");
      return;
    }

    const precoNumero = converterMoedaParaNumero(precoHora);
    if (precoNumero <= 0) {
      Alert.alert("Erro", "Digite um preço válido");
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

      // Converter horários para formato de intervalo
      const horariosFormatados: { [key: string]: { inicio: string; fim: string } } = {};
      Object.keys(horariosFuncionamento).forEach((dia) => {
        const intervalo = converterHorariosParaIntervalo(horariosFuncionamento[dia]);
        if (intervalo) {
          horariosFormatados[dia] = intervalo;
        }
      });

      const dadosQuadra = {
        academia_id: user.id,
        nome: nome.trim(),
        tipo: tipoSuperficie,
        coberta,
        iluminacao: converterMoedaParaNumero(adicionalNoturno) > 0, // true se tem adicional
        preco_hora: precoNumero,
        adicional_noturno: converterMoedaParaNumero(adicionalNoturno),
        ativa,
        horarios_funcionamento: horariosFormatados,
      };

      if (editando) {
        // Atualizar
        const { error } = await supabase
          .from("quadras")
          .update(dadosQuadra)
          .eq("id", editando);

        if (error) throw error;
        Alert.alert("Sucesso", "Quadra atualizada!");
      } else {
        // Criar
        const { error } = await supabase.from("quadras").insert([dadosQuadra]);

        if (error) throw error;
        Alert.alert("Sucesso", "Quadra cadastrada!");
      }

      fecharModal();
      carregarQuadras();
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível salvar a quadra");
    }
  }

  async function handleExcluir(id: string) {
    Alert.alert(
      "Confirmar exclusão",
      "Tem certeza que deseja excluir esta quadra?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("quadras")
                .delete()
                .eq("id", id);

              if (error) throw error;

              Alert.alert("Sucesso", "Quadra excluída!");
              carregarQuadras();
            } catch (error: any) {
              Alert.alert("Erro", "Não foi possível excluir a quadra");
            }
          },
        },
      ]
    );
  }

  async function toggleAtiva(quadra: Quadra) {
    try {
      const { error } = await supabase
        .from("quadras")
        .update({ ativa: !quadra.ativa })
        .eq("id", quadra.id);

      if (error) throw error;

      carregarQuadras();
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível atualizar o status");
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Minhas Quadras" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Minhas Quadras"
        subtitle="Gerencie suas quadras"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {quadras.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="grid-outline" size={64} color="#CCC" />
            <Text style={styles.emptyText}>Nenhuma quadra cadastrada</Text>
            <Text style={styles.emptySubtext}>
              Cadastre suas quadras para começar a receber reservas
            </Text>
          </View>
        ) : (
          quadras.map((quadra) => (
            <View
              key={quadra.id}
              style={[
                styles.quadraCard,
                !quadra.ativa && styles.quadraInativa,
              ]}
            >
              <View style={styles.quadraHeader}>
                <View style={styles.quadraInfo}>
                  <Text style={styles.quadraNome}>{quadra.nome}</Text>
                  <View style={styles.quadraDetalhes}>
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>{quadra.tipo}</Text>
                    </View>
                    {quadra.coberta && (
                      <View style={styles.tag}>
                        <Ionicons name="umbrella" size={12} color="#6D4AFF" />
                        <Text style={styles.tagText}>Coberta</Text>
                      </View>
                    )}
                    {quadra.iluminacao && (
                      <View style={styles.tag}>
                        <Ionicons name="bulb" size={12} color="#F59E0B" />
                        <Text style={styles.tagText}>Iluminação</Text>
                      </View>
                    )}
                  </View>
                </View>
                <TouchableOpacity
                  style={[
                    styles.statusBadge,
                    quadra.ativa ? styles.statusAtiva : styles.statusInativa,
                  ]}
                  onPress={() => toggleAtiva(quadra)}
                >
                  <Text
                    style={[
                      styles.statusText,
                      quadra.ativa
                        ? styles.statusAtivaText
                        : styles.statusInativaText,
                    ]}
                  >
                    {quadra.ativa ? "Ativa" : "Inativa"}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.quadraFooter}>
                <View>
                  <Text style={styles.preco}>
                    R$ {formatarMoeda(quadra.preco_hora || 0)}/hora
                  </Text>
                  {(quadra.adicional_noturno || 0) > 0 && (
                    <Text style={styles.adicional}>
                      + R$ {formatarMoeda(quadra.adicional_noturno || 0)}{" "}
                      (noturno)
                    </Text>
                  )}
                </View>
                <View style={styles.acoes}>
                  <TouchableOpacity
                    style={styles.botaoAcao}
                    onPress={() => abrirModal(quadra)}
                  >
                    <Ionicons name="pencil" size={18} color="#6D4AFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.botaoAcao}
                    onPress={() => handleExcluir(quadra.id)}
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
      <TouchableOpacity style={styles.fabButton} onPress={() => abrirModal()}>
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
                {editando ? "Editar Quadra" : "Nova Quadra"}
              </Text>
              <TouchableOpacity onPress={fecharModal}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm}>
              <Text style={styles.label}>Nome da Quadra *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Quadra 1"
                value={nome}
                onChangeText={setNome}
                maxLength={50}
              />

              <Text style={styles.label}>Tipo de Superfície *</Text>
              <View style={styles.tipoButtons}>
                <TouchableOpacity
                  style={[
                    styles.tipoButton,
                    tipoSuperficie === "saibro" && styles.tipoButtonActive,
                  ]}
                  onPress={() => setTipoSuperficie("saibro")}
                >
                  <Text
                    style={[
                      styles.tipoButtonText,
                      tipoSuperficie === "saibro" &&
                        styles.tipoButtonTextActive,
                    ]}
                  >
                    Saibro
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.tipoButton,
                    tipoSuperficie === "rapida" && styles.tipoButtonActive,
                  ]}
                  onPress={() => setTipoSuperficie("rapida")}
                >
                  <Text
                    style={[
                      styles.tipoButtonText,
                      tipoSuperficie === "rapida" &&
                        styles.tipoButtonTextActive,
                    ]}
                  >
                    Rápida
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.tipoButton,
                    tipoSuperficie === "grama" && styles.tipoButtonActive,
                  ]}
                  onPress={() => setTipoSuperficie("grama")}
                >
                  <Text
                    style={[
                      styles.tipoButtonText,
                      tipoSuperficie === "grama" && styles.tipoButtonTextActive,
                    ]}
                  >
                    Grama
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Preço por Hora (Dia) *</Text>
              <View style={styles.inputMoeda}>
                <Text style={styles.moedaSimbolo}>R$</Text>
                <TextInput
                  style={styles.inputMoedaTexto}
                  placeholder="0,00"
                  value={precoHora}
                  onChangeText={(text) => setPrecoHora(aplicarMascaraMoeda(text))}
                  keyboardType="numeric"
                  maxLength={10}
                />
              </View>

              <Text style={styles.label}>Adicional Noturno (Opcional)</Text>
              <View style={styles.inputMoeda}>
                <Text style={styles.moedaSimbolo}>R$</Text>
                <TextInput
                  style={styles.inputMoedaTexto}
                  placeholder="0,00"
                  value={adicionalNoturno}
                  onChangeText={(text) =>
                    setAdicionalNoturno(aplicarMascaraMoeda(text))
                  }
                  keyboardType="numeric"
                  maxLength={10}
                />
              </View>
              <Text style={styles.hint}>
                Valor extra cobrado para reservas noturnas (com iluminação)
              </Text>

              <View style={styles.checkboxGroup}>
                <TouchableOpacity
                  style={styles.checkbox}
                  onPress={() => setCoberta(!coberta)}
                >
                  <Ionicons
                    name={coberta ? "checkbox" : "square-outline"}
                    size={24}
                    color="#6D4AFF"
                  />
                  <Text style={styles.checkboxLabel}>Quadra Coberta</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.checkbox}
                  onPress={() => setAtiva(!ativa)}
                >
                  <Ionicons
                    name={ativa ? "checkbox" : "square-outline"}
                    size={24}
                    color="#6D4AFF"
                  />
                  <Text style={styles.checkboxLabel}>Quadra Ativa</Text>
                </TouchableOpacity>
              </View>

              {/* Horários de Funcionamento */}
              <Text style={[styles.label, { marginTop: 24 }]}>Horários de Funcionamento</Text>
              <Text style={styles.hint}>Selecione os horários em que a quadra está disponível para aluguel</Text>
              
              {["segunda", "terca", "quarta", "quinta", "sexta", "sabado", "domingo"].map((dia) => (
                <View key={dia} style={styles.diaContainer}>
                  <View style={styles.diaHeader}>
                    <Text style={styles.diaNome}>
                      {dia.charAt(0).toUpperCase() + dia.slice(1)}
                    </Text>
                    <View style={styles.diaAcoes}>
                      <TouchableOpacity
                        onPress={() => selecionarTodosHorarios(dia)}
                        style={styles.botaoAcaoDia}
                      >
                        <Text style={styles.botaoAcaoDiaText}>Todos</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => limparHorarios(dia)}
                        style={styles.botaoAcaoDia}
                      >
                        <Text style={styles.botaoAcaoDiaText}>Limpar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={styles.horariosGrid}>
                    {Array.from({ length: 18 }, (_, i) => {
                      const hora = i + 6;
                      const horario = `${String(hora).padStart(2, "0")}:00`;
                      const selecionado = horariosFuncionamento[dia]?.includes(horario);
                      
                      return (
                        <TouchableOpacity
                          key={horario}
                          style={[
                            styles.horarioChip,
                            selecionado && styles.horarioChipSelecionado,
                          ]}
                          onPress={() => toggleHorario(dia, horario)}
                        >
                          <Text
                            style={[
                              styles.horarioChipText,
                              selecionado && styles.horarioChipTextSelecionado,
                            ]}
                          >
                            {horario}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity style={styles.botaoSalvar} onPress={handleSalvar}>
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
  quadraCard: {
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
  quadraInativa: {
    opacity: 0.6,
  },
  quadraHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  quadraInfo: {
    flex: 1,
  },
  quadraNome: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
  },
  quadraDetalhes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  tagText: {
    fontSize: 12,
    color: "#6B7280",
    textTransform: "capitalize",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusAtiva: {
    backgroundColor: "#D1FAE5",
  },
  statusInativa: {
    backgroundColor: "#FEE2E2",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  statusAtivaText: {
    color: "#059669",
  },
  statusInativaText: {
    color: "#DC2626",
  },
  quadraFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  preco: {
    fontSize: 18,
    fontWeight: "700",
    color: "#10B981",
  },
  adicional: {
    fontSize: 13,
    fontWeight: "600",
    color: "#F59E0B",
    marginTop: 2,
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
  tipoButtons: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  tipoButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: "#F9FAFB",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    alignItems: "center",
  },
  tipoButtonActive: {
    backgroundColor: "#EDE9FE",
    borderColor: "#6D4AFF",
  },
  tipoButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  tipoButtonTextActive: {
    color: "#6D4AFF",
  },
  inputMoeda: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  moedaSimbolo: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
    marginRight: 8,
  },
  inputMoedaTexto: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 14,
    color: "#1F2937",
  },
  hint: {
    fontSize: 13,
    color: "#9CA3AF",
    marginBottom: 16,
    fontStyle: "italic",
  },
  checkboxGroup: {
    gap: 12,
    marginTop: 8,
  },
  checkbox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
  // Estilos para horários de funcionamento
  diaContainer: {
    marginBottom: 20,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  diaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  diaNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  diaAcoes: {
    flexDirection: "row",
    gap: 8,
  },
  botaoAcaoDia: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
  },
  botaoAcaoDiaText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  horariosGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  horarioChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#FFF",
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    minWidth: 60,
    alignItems: "center",
  },
  horarioChipSelecionado: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  horarioChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  horarioChipTextSelecionado: {
    color: "#FFF",
  },
});
