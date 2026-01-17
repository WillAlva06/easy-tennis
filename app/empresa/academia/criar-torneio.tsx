// app/empresa/academia/criar-torneio.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState, useEffect } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";
import { uploadImage } from "../../../lib/uploadImage";
import { useTrial } from "../../../hooks/useTrial";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { notifyNewTournament } from "../../../lib/notifications";

type Step = 1 | 2 | 3 | 4 | 5 | 6;

type CategoriaCustomizada = {
  id: string;
  nome: string;
};

type TorneioData = {
  // Step 1: Informações Básicas
  nome: string;
  dataInicio: Date | null;
  dataFim: Date | null;
  local: string;
  descricao: string;
  fotoUri: string | null;

  // Step 2: Categorias
  categoriasGenero: string[]; // ['masculino', 'feminino', 'misto']
  categoriasTipo: string[]; // ['simples', 'duplas']
  categoriasNivel: string[]; // ['avancado', 'intermediario_a', etc]
  categoriasCustomizadas: CategoriaCustomizada[];
  vagasPorCategoria: string;

  // Step 3: Formato de Jogo e Valores
  formatoJogo: "simples" | "duplas" | "ambos";
  taxaInscricaoSimples: string;
  taxaInscricaoDuplas: string;
  taxaInscricaoAmbos: string;

  // Step 4: Sistema de Disputa
  sistemaDisputa:
    | "eliminatoria_simples"
    | "eliminatoria_dupla"
    | "round_robin"
    | "grupos_mata_mata";

  // Step 5: Formato dos Sets
  formatoSets: "melhor_1" | "melhor_3" | "super_tiebreak";
  tiebreakTerceiro: boolean;

  // Step 6: Inscrições
  periodoInscricaoInicio: Date | null;
  periodoInscricaoFim: Date | null;
  maximoInscritos: string;
  aprovacaoAutomatica: boolean;
  visibilidade: "publico" | "privado";
  tipoInscricao: "livre" | "por_elo";
};

const GENERO_OPCOES = [
  { label: "Masculino", value: "masculino" },
  { label: "Feminino", value: "feminino" },
  { label: "Misto", value: "misto" },
];

const TIPO_OPCOES = [
  { label: "Simples", value: "simples" },
  { label: "Duplas", value: "duplas" },
];

const NIVEL_OPCOES = [
  { label: "Avançado", value: "avancado" },
  { label: "Intermediário A", value: "intermediario_a" },
  { label: "Intermediário B", value: "intermediario_b" },
  { label: "Intermediário C", value: "intermediario_c" },
  { label: "Básico", value: "basico" },
  { label: "Iniciante", value: "iniciante" },
];

const FORMATO_JOGO_OPCOES = [
  { value: "simples", label: "Simples", icon: "person" },
  { value: "duplas", label: "Duplas", icon: "people" },
  { value: "ambos", label: "Ambos", icon: "people-circle" },
];

const SISTEMA_DISPUTA_OPCOES = [
  {
    value: "eliminatoria_simples",
    label: "Eliminatória Simples",
    desc: "Perde 1, sai",
  },
  {
    value: "eliminatoria_dupla",
    label: "Eliminatória Dupla",
    desc: "Perde 2, sai (repescagem)",
  },
  {
    value: "round_robin",
    label: "Round Robin",
    desc: "Todos contra todos",
  },
  {
    value: "grupos_mata_mata",
    label: "Grupos + Mata-mata",
    desc: "Fase de grupos → Eliminatória",
  },
];

const FORMATO_SETS_OPCOES = [
  { value: "melhor_1", label: "Melhor de 1 set", desc: "Rápido" },
  { value: "melhor_3", label: "Melhor de 3 sets", desc: "Padrão" },
  { value: "super_tiebreak", label: "Super tie-break", desc: "1 set + tie-break" },
];

export default function CriarTorneioScreen() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  
  const { trialStatus } = useTrial(userId || undefined);
  const isPremium = trialStatus.planType === 'premium';
  const isTrialActive = trialStatus.isInTrial;
  const isTrialExpired = !trialStatus.isInTrial && !trialStatus.hasActivePlan;
  const [showDatePicker, setShowDatePicker] = useState<
    "dataInicio" | "dataFim" | "inscricaoInicio" | "inscricaoFim" | null
  >(null);

  // Carregar userId ao montar o componente
  useEffect(() => {
    async function loadUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
      }
    }
    loadUser();
  }, []);
  const [novaCategoria, setNovaCategoria] = useState("");

  const [data, setData] = useState<TorneioData>({
    nome: "",
    dataInicio: null,
    dataFim: null,
    local: "",
    descricao: "",
    fotoUri: null,
    categoriasGenero: [],
    categoriasTipo: [],
    categoriasNivel: [],
    categoriasCustomizadas: [],
    vagasPorCategoria: "",
    formatoJogo: "simples",
    taxaInscricaoSimples: "",
    taxaInscricaoDuplas: "",
    taxaInscricaoAmbos: "",
    sistemaDisputa: "eliminatoria_simples",
    formatoSets: "melhor_3",
    tiebreakTerceiro: true,
    periodoInscricaoInicio: null,
    periodoInscricaoFim: null,
    maximoInscritos: "",
    aprovacaoAutomatica: false,
    visibilidade: "publico",
    tipoInscricao: "livre",  });

  function updateData(field: keyof TorneioData, value: any) {
    setData((prev) => ({ ...prev, [field]: value }));
  }

  function formatarData(date: Date | null): string {
    if (!date) return "";
    const dia = String(date.getDate()).padStart(2, "0");
    const mes = String(date.getMonth() + 1).padStart(2, "0");
    const ano = date.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  function converterDataParaSQL(date: Date | null): string {
    if (!date) return "";
    const ano = date.getFullYear();
    const mes = String(date.getMonth() + 1).padStart(2, "0");
    const dia = String(date.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
  }

  function toggleItemArray(array: string[], item: string): string[] {
    return array.includes(item)
      ? array.filter((i) => i !== item)
      : [...array, item];
  }

  function adicionarCategoriaCustomizada() {
    if (!novaCategoria.trim()) return;
    const novaId = Date.now().toString();
    updateData("categoriasCustomizadas", [
      ...data.categoriasCustomizadas,
      { id: novaId, nome: novaCategoria.trim() },
    ]);
    setNovaCategoria("");
  }

  function removerCategoriaCustomizada(id: string) {
    updateData(
      "categoriasCustomizadas",
      data.categoriasCustomizadas.filter((c) => c.id !== id)
    );
  }

  async function selecionarFoto() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permissão necessária", "Precisamos de acesso à galeria.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      updateData("fotoUri", result.assets[0].uri);
    }
  }

  function nextStep() {
    if (currentStep < 6) {
      setCurrentStep((prev) => (prev + 1) as Step);
    }
  }

  function prevStep() {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as Step);
    }
  }

  async function uploadFoto(uri: string): Promise<string | null> {
    return await uploadImage(uri, "fotos", "torneios");
  }

  async function handleSubmit() {
    // Verificar plano antes de criar torneio
    if (!isPremium && !isTrialActive) {
      setShowUpgradeModal(true);
      return;
    }

    try {
      setLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }
      
      setUserId(user.id);

      // Buscar empresa do usuário
      const { data: empresa, error: empresaError } = await supabase
        .from("empresas")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (empresaError || !empresa) {
        Alert.alert("Erro", "Empresa não encontrada. Cadastre sua empresa primeiro.");
        return;
      }

      // Upload da foto se existir
      let fotoPath: string | null = null;
      if (data.fotoUri) {
        fotoPath = await uploadFoto(data.fotoUri);
      }

      // Montar array de categorias combinadas
      const categoriasCombinadas: string[] = [];

      // Categorias padrão (combinação de gênero × tipo × nível)
      if (
        data.categoriasGenero.length > 0 &&
        data.categoriasTipo.length > 0 &&
        data.categoriasNivel.length > 0
      ) {
        for (const genero of data.categoriasGenero) {
          for (const tipo of data.categoriasTipo) {
            for (const nivel of data.categoriasNivel) {
              categoriasCombinadas.push(`${genero}_${tipo}_${nivel}`);
            }
          }
        }
      }

      // Adicionar categorias customizadas
      data.categoriasCustomizadas.forEach((cat) => {
        categoriasCombinadas.push(`custom_${cat.id}_${cat.nome}`);
      });

      // Determinar taxa de inscrição baseada no formato
      let taxaInscricao = 0;
      if (data.formatoJogo === "simples") {
        taxaInscricao = parseFloat(data.taxaInscricaoSimples || "0");
      } else if (data.formatoJogo === "duplas") {
        taxaInscricao = parseFloat(data.taxaInscricaoDuplas || "0");
      } else {
        taxaInscricao = parseFloat(data.taxaInscricaoAmbos || "0");
      }

      // Criar torneio no Supabase
      const { error } = await supabase.from("torneios").insert({
        empresa_id: empresa.id,
        organizador_id: user.id,
        nome: data.nome,
        descricao: data.descricao,
        local: data.local,
        data_inicio: converterDataParaSQL(data.dataInicio),
        data_fim: converterDataParaSQL(data.dataFim),
        
        // Configurações de inscrição
        visibilidade: data.visibilidade,
        tipo_inscricao: data.tipoInscricao,
        inscricoes_abertas: true,
        max_inscritos_por_categoria: parseInt(data.vagasPorCategoria || "32"),
        categorias_aceitas: categoriasCombinadas,
        
        // Formato do torneio
        formato_eliminacao: data.sistemaDisputa === "eliminatoria_dupla" ? "dupla" : "simples",
        formato_partida: data.formatoSets === "melhor_1" ? "melhor_de_1" : data.formatoSets === "melhor_3" ? "melhor_de_3" : "match_tiebreak",
        
        // Status
        status: "inscricoes_abertas",
        
        // Config adicional (JSON para dados extras)
        config: {
          foto: fotoPath,
          formato_jogo: data.formatoJogo,
          taxa_inscricao: taxaInscricao,
          taxa_inscricao_simples: parseFloat(data.taxaInscricaoSimples || "0"),
          taxa_inscricao_duplas: parseFloat(data.taxaInscricaoDuplas || "0"),
          taxa_inscricao_ambos: parseFloat(data.taxaInscricaoAmbos || "0"),
          sistema_disputa: data.sistemaDisputa,
          tiebreak_terceiro: data.tiebreakTerceiro,
          periodo_inscricao_inicio: converterDataParaSQL(data.periodoInscricaoInicio),
          periodo_inscricao_fim: converterDataParaSQL(data.periodoInscricaoFim),
          maximo_inscritos: parseInt(data.maximoInscritos || "0"),
          aprovacao_automatica: data.aprovacaoAutomatica,
        },
      });

      if (error) {
        Alert.alert(
          "Erro",
          error.message || "Não foi possível criar o torneio."
        );
        return;
      }

      // Buscar IDs de jogadores para notificar (público)
      if (data.visibilidade === "publico") {
        try {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("id")
            .eq("tipo_conta", "jogador")
            .limit(1000);

          if (profiles && profiles.length > 0) {
            const userIds = profiles.map((p) => p.id);
            // Enviar notificação em background (não bloquear UI)
            notifyNewTournament(userIds, data.nome, "").catch(console.error);
          }
        } catch (notifError) {
          console.error("Erro ao enviar notificações:", notifError);
        }
      }

      Alert.alert("Sucesso!", "Torneio criado com sucesso!", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (err) {
      Alert.alert("Erro", "Ocorreu um erro ao criar o torneio");
    } finally {
      setLoading(false);
    }
  }

  function renderStep() {
    switch (currentStep) {
      case 1:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Informações Básicas</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nome do Torneio *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Torneio de Verão 2025"
                value={data.nome}
                onChangeText={(v) => updateData("nome", v)}
              />
            </View>

            <View style={styles.inputRow}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.label}>Data Início *</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker("dataInicio")}
                >
                  <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                  <Text style={styles.dateButtonText}>
                    {formatarData(data.dataInicio) || "Selecionar"}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.label}>Data Fim *</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker("dataFim")}
                >
                  <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                  <Text style={styles.dateButtonText}>
                    {formatarData(data.dataFim) || "Selecionar"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {showDatePicker && (
              <DateTimePicker
                value={
                  showDatePicker === "dataInicio"
                    ? data.dataInicio || new Date()
                    : data.dataFim || new Date()
                }
                mode="date"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowDatePicker(null);
                  if (event.type === "set" && selectedDate) {
                    if (showDatePicker === "dataInicio") {
                      updateData("dataInicio", selectedDate);
                    } else {
                      updateData("dataFim", selectedDate);
                    }
                  }
                }}
              />
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Local *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Clube de Tênis XYZ"
                value={data.local}
                onChangeText={(v) => updateData("local", v)}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Descrição</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Descreva o torneio..."
                value={data.descricao}
                onChangeText={(v) => updateData("descricao", v)}
                multiline
                numberOfLines={4}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Foto do Torneio</Text>
              <TouchableOpacity
                style={styles.photoButton}
                onPress={selecionarFoto}
              >
                {data.fotoUri ? (
                  <Image source={{ uri: data.fotoUri }} style={styles.photoPreview} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons name="camera-outline" size={32} color="#999" />
                    <Text style={styles.photoPlaceholderText}>
                      Adicionar Foto
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Categorias</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Gênero *</Text>
              <View style={styles.categoriasList}>
                {GENERO_OPCOES.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.categoriaChip,
                      data.categoriasGenero.includes(opt.value) &&
                        styles.categoriaChipActive,
                    ]}
                    onPress={() =>
                      updateData(
                        "categoriasGenero",
                        toggleItemArray(data.categoriasGenero, opt.value)
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.categoriaChipText,
                        data.categoriasGenero.includes(opt.value) &&
                          styles.categoriaChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Tipo *</Text>
              <View style={styles.categoriasList}>
                {TIPO_OPCOES.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.categoriaChip,
                      data.categoriasTipo.includes(opt.value) &&
                        styles.categoriaChipActive,
                    ]}
                    onPress={() =>
                      updateData(
                        "categoriasTipo",
                        toggleItemArray(data.categoriasTipo, opt.value)
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.categoriaChipText,
                        data.categoriasTipo.includes(opt.value) &&
                          styles.categoriaChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nível *</Text>
              <View style={styles.categoriasList}>
                {NIVEL_OPCOES.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.categoriaChip,
                      data.categoriasNivel.includes(opt.value) &&
                        styles.categoriaChipActive,
                    ]}
                    onPress={() =>
                      updateData(
                        "categoriasNivel",
                        toggleItemArray(data.categoriasNivel, opt.value)
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.categoriaChipText,
                        data.categoriasNivel.includes(opt.value) &&
                          styles.categoriaChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Categorias Personalizadas</Text>
              <View style={styles.customCategoryRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Ex: 60+, Misto Duplas"
                  value={novaCategoria}
                  onChangeText={setNovaCategoria}
                />
                <TouchableOpacity
                  style={styles.addButton}
                  onPress={adicionarCategoriaCustomizada}
                >
                  <Ionicons name="add" size={24} color="#FFF" />
                </TouchableOpacity>
              </View>
              {data.categoriasCustomizadas.length > 0 && (
                <View style={styles.customCategoriesList}>
                  {data.categoriasCustomizadas.map((cat) => (
                    <View key={cat.id} style={styles.customCategoryItem}>
                      <Text style={styles.customCategoryText}>{cat.nome}</Text>
                      <TouchableOpacity
                        onPress={() => removerCategoriaCustomizada(cat.id)}
                      >
                        <Ionicons name="close-circle" size={20} color="#FF3B30" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Vagas por Categoria *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 16"
                value={data.vagasPorCategoria}
                onChangeText={(v) => updateData("vagasPorCategoria", v)}
                keyboardType="number-pad"
              />
            </View>
          </View>
        );

      case 3:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Formato e Valores</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Formato de Jogo *</Text>
              <View style={styles.optionsGrid}>
                {FORMATO_JOGO_OPCOES.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.optionCard,
                      data.formatoJogo === opt.value && styles.optionCardActive,
                    ]}
                    onPress={() => updateData("formatoJogo", opt.value)}
                  >
                    <Ionicons
                      name={opt.icon as any}
                      size={32}
                      color={
                        data.formatoJogo === opt.value ? "#7D3CFF" : "#999"
                      }
                    />
                    <Text
                      style={[
                        styles.optionLabel,
                        data.formatoJogo === opt.value && styles.optionLabelActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Taxa de Inscrição (R$)</Text>
              {data.formatoJogo === "simples" && (
                <TextInput
                  style={styles.input}
                  placeholder="Valor para Simples"
                  value={data.taxaInscricaoSimples}
                  onChangeText={(v) => updateData("taxaInscricaoSimples", v)}
                  keyboardType="decimal-pad"
                />
              )}
              {data.formatoJogo === "duplas" && (
                <TextInput
                  style={styles.input}
                  placeholder="Valor para Duplas"
                  value={data.taxaInscricaoDuplas}
                  onChangeText={(v) => updateData("taxaInscricaoDuplas", v)}
                  keyboardType="decimal-pad"
                />
              )}
              {data.formatoJogo === "ambos" && (
                <>
                  <TextInput
                    style={[styles.input, { marginBottom: 8 }]}
                    placeholder="Valor para Simples"
                    value={data.taxaInscricaoSimples}
                    onChangeText={(v) => updateData("taxaInscricaoSimples", v)}
                    keyboardType="decimal-pad"
                  />
                  <TextInput
                    style={[styles.input, { marginBottom: 8 }]}
                    placeholder="Valor para Duplas"
                    value={data.taxaInscricaoDuplas}
                    onChangeText={(v) => updateData("taxaInscricaoDuplas", v)}
                    keyboardType="decimal-pad"
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Valor para Ambos (desconto)"
                    value={data.taxaInscricaoAmbos}
                    onChangeText={(v) => updateData("taxaInscricaoAmbos", v)}
                    keyboardType="decimal-pad"
                  />
                  <Text style={styles.hint}>
                    💡 Ofereça desconto para quem se inscrever em ambas
                  </Text>
                </>
              )}
            </View>
          </View>
        );

      case 4:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Sistema de Disputa</Text>

            <View style={styles.optionsList}>
              {SISTEMA_DISPUTA_OPCOES.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.optionListCard,
                    data.sistemaDisputa === opt.value &&
                      styles.optionListCardActive,
                  ]}
                  onPress={() => updateData("sistemaDisputa", opt.value)}
                >
                  <View style={styles.optionListContent}>
                    <Text
                      style={[
                        styles.optionListLabel,
                        data.sistemaDisputa === opt.value &&
                          styles.optionListLabelActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    <Text style={styles.optionListDesc}>{opt.desc}</Text>
                  </View>
                  {data.sistemaDisputa === opt.value && (
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color="#7D3CFF"
                    />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );

      case 5:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Formato dos Sets</Text>

            <View style={styles.optionsList}>
              {FORMATO_SETS_OPCOES.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.optionListCard,
                    data.formatoSets === opt.value && styles.optionListCardActive,
                  ]}
                  onPress={() => updateData("formatoSets", opt.value)}
                >
                  <View style={styles.optionListContent}>
                    <Text
                      style={[
                        styles.optionListLabel,
                        data.formatoSets === opt.value &&
                          styles.optionListLabelActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    <Text style={styles.optionListDesc}>{opt.desc}</Text>
                  </View>
                  {data.formatoSets === opt.value && (
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color="#7D3CFF"
                    />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            {data.formatoSets === "melhor_3" && (
              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() =>
                  updateData("tiebreakTerceiro", !data.tiebreakTerceiro)
                }
              >
                <Ionicons
                  name={
                    data.tiebreakTerceiro ? "checkbox" : "square-outline"
                  }
                  size={24}
                  color={data.tiebreakTerceiro ? "#7D3CFF" : "#999"}
                />
                <Text style={styles.checkboxLabel}>
                  Tie-break no 3º set (10 pontos)
                </Text>
              </TouchableOpacity>
            )}
          </View>
        );

      case 6:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Inscrições</Text>

            <View style={styles.inputRow}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.label}>Início Inscrições *</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker("inscricaoInicio")}
                >
                  <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                  <Text style={styles.dateButtonText}>
                    {formatarData(data.periodoInscricaoInicio) || "Selecionar"}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.label}>Fim Inscrições *</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker("inscricaoFim")}
                >
                  <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                  <Text style={styles.dateButtonText}>
                    {formatarData(data.periodoInscricaoFim) || "Selecionar"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {showDatePicker && (
              <DateTimePicker
                value={
                  showDatePicker === "inscricaoInicio"
                    ? data.periodoInscricaoInicio || new Date()
                    : data.periodoInscricaoFim || new Date()
                }
                mode="date"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowDatePicker(null);
                  if (event.type === "set" && selectedDate) {
                    if (showDatePicker === "inscricaoInicio") {
                      updateData("periodoInscricaoInicio", selectedDate);
                    } else {
                      updateData("periodoInscricaoFim", selectedDate);
                    }
                  }
                }}
              />
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Máximo de Inscritos</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 64"
                value={data.maximoInscritos}
                onChangeText={(v) => updateData("maximoInscritos", v)}
                keyboardType="number-pad"
              />
            </View>

            {/* Visibilidade */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Visibilidade *</Text>
              <View style={styles.optionsRow}>
                <TouchableOpacity
                  style={[
                    styles.optionChip,
                    data.visibilidade === "publico" && styles.optionChipActive,
                  ]}
                  onPress={() => updateData("visibilidade", "publico")}
                >
                  <Ionicons
                    name="globe-outline"
                    size={18}
                    color={data.visibilidade === "publico" ? "#7D3CFF" : "#666"}
                  />
                  <Text
                    style={[
                      styles.optionChipText,
                      data.visibilidade === "publico" && styles.optionChipTextActive,
                    ]}
                  >
                    Público
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.optionChip,
                    data.visibilidade === "privado" && styles.optionChipActive,
                  ]}
                  onPress={() => updateData("visibilidade", "privado")}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={data.visibilidade === "privado" ? "#7D3CFF" : "#666"}
                  />
                  <Text
                    style={[
                      styles.optionChipText,
                      data.visibilidade === "privado" && styles.optionChipTextActive,
                    ]}
                  >
                    Privado
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.helperText}>
                {data.visibilidade === "publico"
                  ? "Aparece na lista de torneios para todos"
                  : "Só quem tem o link pode ver e pedir acesso"}
              </Text>
            </View>

            {/* Tipo de Inscrição */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Tipo de Inscrição *</Text>
              <View style={styles.optionsRow}>
                <TouchableOpacity
                  style={[
                    styles.optionChip,
                    data.tipoInscricao === "livre" && styles.optionChipActive,
                  ]}
                  onPress={() => updateData("tipoInscricao", "livre")}
                >
                  <Ionicons
                    name="hand-left-outline"
                    size={18}
                    color={data.tipoInscricao === "livre" ? "#7D3CFF" : "#666"}
                  />
                  <Text
                    style={[
                      styles.optionChipText,
                      data.tipoInscricao === "livre" && styles.optionChipTextActive,
                    ]}
                  >
                    Livre
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.optionChip,
                    data.tipoInscricao === "por_elo" && styles.optionChipActive,
                  ]}
                  onPress={() => updateData("tipoInscricao", "por_elo")}
                >
                  <Ionicons
                    name="stats-chart-outline"
                    size={18}
                    color={data.tipoInscricao === "por_elo" ? "#7D3CFF" : "#666"}
                  />
                  <Text
                    style={[
                      styles.optionChipText,
                      data.tipoInscricao === "por_elo" && styles.optionChipTextActive,
                    ]}
                  >
                    Por ELO
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.helperText}>
                {data.tipoInscricao === "livre"
                  ? "Jogador escolhe a categoria que deseja"
                  : "Sistema sugere categoria baseada no ELO do jogador"}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() =>
                updateData("aprovacaoAutomatica", !data.aprovacaoAutomatica)
              }
            >
              <Ionicons
                name={
                  data.aprovacaoAutomatica ? "checkbox" : "square-outline"
                }
                size={24}
                color={data.aprovacaoAutomatica ? "#7D3CFF" : "#999"}
              />
              <Text style={styles.checkboxLabel}>
                Aprovação automática de inscrições
              </Text>
            </TouchableOpacity>

            {/* Preview */}
            <View style={styles.previewCard}>
              <Text style={styles.previewTitle}>📋 Resumo do Torneio</Text>
              <Text style={styles.previewText}>
                <Text style={styles.previewLabel}>Nome:</Text> {data.nome}
              </Text>
              <Text style={styles.previewText}>
                <Text style={styles.previewLabel}>Período:</Text>{" "}
                {formatarData(data.dataInicio)} a {formatarData(data.dataFim)}
              </Text>
              <Text style={styles.previewText}>
                <Text style={styles.previewLabel}>Local:</Text> {data.local}
              </Text>
              <Text style={styles.previewText}>
                <Text style={styles.previewLabel}>Categorias:</Text>{" "}
                {data.categoriasGenero.length} gêneros × {data.categoriasTipo.length} tipos × {data.categoriasNivel.length} níveis
                {data.categoriasCustomizadas.length > 0 && ` + ${data.categoriasCustomizadas.length} personalizadas`}
              </Text>
              <Text style={styles.previewText}>
                <Text style={styles.previewLabel}>Formato:</Text>{" "}
                {FORMATO_JOGO_OPCOES.find((f) => f.value === data.formatoJogo)?.label}
              </Text>
              <Text style={styles.previewText}>
                <Text style={styles.previewLabel}>Sistema:</Text>{" "}
                {SISTEMA_DISPUTA_OPCOES.find((s) => s.value === data.sistemaDisputa)?.label}
              </Text>
            </View>
          </View>
        );

      default:
        return null;
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Criar Torneio" subtitle="Configure seu torneio" showBack />

      {/* Progress */}
      <View style={styles.progressContainer}>
        {[1, 2, 3, 4, 5, 6].map((step) => (
          <View
            key={step}
            style={[
              styles.progressDot,
              step <= currentStep && styles.progressDotActive,
            ]}
          />
        ))}
      </View>

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {renderStep()}
        </ScrollView>

        {/* Botões de Navegação */}
        <View style={styles.navigation}>
          {currentStep > 1 && (
            <TouchableOpacity
              style={styles.navButtonSecondary}
              onPress={prevStep}
            >
              <Ionicons name="arrow-back" size={20} color="#7D3CFF" />
              <Text style={styles.navButtonSecondaryText}>Voltar</Text>
            </TouchableOpacity>
          )}

          {currentStep < 6 ? (
            <TouchableOpacity
              style={[styles.navButtonPrimary, currentStep === 1 && { flex: 1 }]}
              onPress={nextStep}
            >
              <Text style={styles.navButtonPrimaryText}>Próximo</Text>
              <Ionicons name="arrow-forward" size={20} color="#FFF" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.navButtonPrimary, { flex: 1 }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <Text style={styles.navButtonPrimaryText}>
                {loading ? "Criando..." : "Criar Torneio"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
      
      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  progressContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  progressDot: {
    width: 40,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E0E0E0",
  },
  progressDotActive: {
    backgroundColor: "#7D3CFF",
  },
  content: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  stepContent: {
    gap: 20,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#333",
    marginBottom: 8,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
  },
  input: {
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  inputRow: {
    flexDirection: "row",
    gap: 12,
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  dateButtonText: {
    fontSize: 16,
    color: "#333",
    flex: 1,
  },
  photoButton: {
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#E0E0E0",
    borderStyle: "dashed",
  },
  photoPreview: {
    width: "100%",
    height: 180,
    resizeMode: "cover",
  },
  photoPlaceholder: {
    height: 180,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    gap: 8,
  },
  photoPlaceholderText: {
    fontSize: 14,
    color: "#999",
  },
  categoriasList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoriaChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#F8F9FA",
    borderWidth: 2,
    borderColor: "#E0E0E0",
  },
  categoriaChipActive: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  categoriaChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  categoriaChipTextActive: {
    color: "#7D3CFF",
  },
  customCategoryRow: {
    flexDirection: "row",
    gap: 8,
  },
  addButton: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: "#7D3CFF",
    justifyContent: "center",
    alignItems: "center",
  },
  customCategoriesList: {
    gap: 8,
    marginTop: 8,
  },
  customCategoryItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F5F0FF",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  customCategoryText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  optionsGrid: {
    flexDirection: "row",
    gap: 12,
  },
  optionCard: {
    flex: 1,
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    gap: 12,
    borderWidth: 2,
    borderColor: "#E0E0E0",
  },
  optionCardActive: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
    textAlign: "center",
  },
  optionLabelActive: {
    color: "#7D3CFF",
  },
  hint: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },
  optionsList: {
    gap: 12,
  },
  optionListCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 2,
    borderColor: "#E0E0E0",
  },
  optionListCardActive: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  optionListContent: {
    flex: 1,
  },
  optionListLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
  },
  optionListLabelActive: {
    color: "#7D3CFF",
  },
  optionListDesc: {
    fontSize: 12,
    color: "#666",
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  checkboxLabel: {
    fontSize: 14,
    color: "#333",
  },
  previewCard: {
    backgroundColor: "#F5F0FF",
    borderRadius: 12,
    padding: 16,
    gap: 8,
    marginTop: 8,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    marginBottom: 8,
  },
  previewText: {
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
  },
  previewLabel: {
    fontWeight: "600",
    color: "#333",
  },
  navigation: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    gap: 12,
    padding: 20,
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  navButtonSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#7D3CFF",
  },
  navButtonSecondaryText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  navButtonPrimary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: "#7D3CFF",
  },
  navButtonPrimaryText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  helperText: {
    fontSize: 12,
    color: "#999",
    marginTop: 4,
  },
  optionsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  optionChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#F8F9FA",
    borderWidth: 2,
    borderColor: "#E0E0E0",
  },
  optionChipActive: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  optionChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  optionChipTextActive: {
    color: "#7D3CFF",
  },
});
