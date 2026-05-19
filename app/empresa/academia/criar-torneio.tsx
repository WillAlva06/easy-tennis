// app/empresa/academia/criar-torneio.tsx - VERSÃO MELHORADA COM UX APRIMORADA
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
  ActivityIndicator,
  Modal,
  FlatList,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";
import { uploadImage } from "../../../lib/uploadImage";
import { useTrial } from "../../../hooks/useTrial";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { notifyNewTournament } from "../../../lib/notifications";

type Step = 1 | 2 | 3 | 4;

type CategoriaCustomizada = {
  id: string;
  nome: string;
  tipo: "simples" | "duplas";
  genero: "masculino" | "feminino" | "misto";
};

type CategoriaFormatada = {
  tipo: "simples" | "duplas";
  nivel: string;
  genero: "masculino" | "feminino" | "misto";
};

type Categoria = CategoriaFormatada | CategoriaCustomizada;

type FormatoSets = {
  id: string;
  nome: string;
  tipo: "melhor_1" | "melhor_3" | "super_tiebreak";
  categoriasSelecionadas: number[];
};

type SistemaDisputa = {
  id: string;
  nome: string;
  tipo: "eliminatoria_simples" | "eliminatoria_dupla" | "round_robin" | "grupos_mata_mata";
  categoriasSelecionadas: number[];
};

type TorneioData = {
  nome: string;
  dataInicio: Date | null;
  dataFim: Date | null;
  local: string;
  endereco: string;
  numero: string;
  complemento: string;
  cidade: string;
  estado: string;
  descricaoCurta: string;
  descricaoLonga: string;
  fotoUri: string | null;
  categorias: Categoria[];
  vagasPorCategoria: string;
  periodoInscricaoInicio: Date | null;
  periodoInscricaoFim: Date | null;
  formatosSets: FormatoSets[];
  sistemaDisputa: SistemaDisputa[];
  tiebreakTerceiro: boolean;
  taxaInscricaoSimples: string;
  taxaInscricaoDuplas: string;
  taxaInscricaoAmbos: string;
  temCamiseta: boolean;
  tamanhosCamiseta: string[];
  visibilidade: "publico" | "privado";
  tipoInscricao: "livre" | "por_elo";
  prazoPagamentoDias: string;
  prazoEsperaDias: string;
};

const NIVEL_OPCOES = [
  { label: "Avançado", value: "avancado" },
  { label: "Intermediário A", value: "intermediario_a" },
  { label: "Intermediário B", value: "intermediario_b" },
  { label: "Intermediário C", value: "intermediario_c" },
  { label: "Básico", value: "basico" },
  { label: "Iniciante", value: "iniciante" },
];

const GENERO_OPCOES = [
  { label: "Masculino", value: "masculino" },
  { label: "Feminino", value: "feminino" },
  { label: "Misto", value: "misto" },
];

const TIPO_OPCOES = [
  { label: "Simples", value: "simples" },
  { label: "Duplas", value: "duplas" },
];

const TAMANHOS_CAMISETA = ["P", "M", "G", "GG", "XG", "XXG"];

const SISTEMA_DISPUTA_OPCOES = [
  { value: "eliminatoria_simples", label: "Eliminatória Simples", desc: "Perde 1, sai" },
  { value: "eliminatoria_dupla", label: "Eliminatória Dupla", desc: "Perde 2, sai (repescagem)" },
  { value: "round_robin", label: "Round Robin", desc: "Todos contra todos" },
  { value: "grupos_mata_mata", label: "Grupos + Mata-mata", desc: "Fase de grupos → Eliminatória" },
];

const FORMATO_SETS_OPCOES = [
  { value: "melhor_1", label: "Melhor de 1 set", desc: "Rápido" },
  { value: "melhor_3", label: "Melhor de 3 sets", desc: "Padrão" },
  { value: "super_tiebreak", label: "Super tie-break", desc: "1 set + tie-break" },
];

const ESTADOS_BRASIL = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO"
];

function ModalPicker({
  visible,
  title,
  options,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: Array<{ label: string; value: string }>;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#1F2937" />
            </TouchableOpacity>
          </View>

          <FlatList
            data={options}
            keyExtractor={(item) => item.value}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.modalOption}
                onPress={() => {
                  onSelect(item.value);
                  onClose();
                }}
              >
                <Text style={styles.modalOptionText}>{item.label}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

function ModalMultiSelect({
  visible,
  title,
  items,
  selectedIndexes,
  onToggle,
  onClose,
}: {
  visible: boolean;
  title: string;
  items: Array<{ label: string; index: number }>;
  selectedIndexes: number[];
  onToggle: (index: number) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#1F2937" />
            </TouchableOpacity>
          </View>

          <FlatList
            data={items}
            keyExtractor={(item) => item.index.toString()}
            renderItem={({ item }) => (
      <TouchableOpacity
                    style={styles.modalCheckboxRow}
                    onPress={() => onToggle(item.index)}
                  >
                    <View style={[styles.checkbox, selectedIndexes.includes(item.index) && styles.checkboxActive]}>
                      {selectedIndexes.includes(item.index) && <Ionicons name="checkmark" size={16} color="#FFF" />}
                    </View>
                    <Text style={styles.modalCheckboxText}>{item.label}</Text>
                  </TouchableOpacity>
            )}
          />

          <TouchableOpacity style={styles.modalCloseButton} onPress={onClose}>
            <Text style={styles.modalCloseButtonText}>Pronto</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export default function CriarTorneioScreen() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const { trialStatus } = useTrial(userId || undefined);
  // Verificar se é premium: plan_type === 'premium' OU plano === 'premium'
  const isPremium = trialStatus.planType === 'premium' || trialStatus.isInTrial || trialStatus.plan_type === 'premium';
  const isTrialActive = trialStatus.isInTrial;

  const [showDatePicker, setShowDatePicker] = useState<
    "dataInicio" | "dataFim" | "inscricaoInicio" | "inscricaoFim" | null
  >(null);

  const [showModalEstado, setShowModalEstado] = useState(false);
  const [showModalTipo, setShowModalTipo] = useState(false);
  const [showModalNivel, setShowModalNivel] = useState(false);
  const [showModalGenero, setShowModalGenero] = useState(false);
  const [showModalCategoriaCustomizada, setShowModalCategoriaCustomizada] = useState(false);
  const [showModalCategoriasSelecionadas, setShowModalCategoriasSelecionadas] = useState(false);
  const [showModalFormatoCategoria, setShowModalFormatoCategoria] = useState(false);
  const [showModalSistemaCategoria, setShowModalSistemaCategoria] = useState(false);

  const [novaCategoria, setNovaCategoria] = useState("");
  const [novoTipoCategoria, setNovoTipoCategoria] = useState<"simples" | "duplas">("simples");
  const [novoGeneroCategoria, setNovoGeneroCategoria] = useState<"masculino" | "feminino" | "misto">("misto");
  const [nivelSelecionados, setNivelSelecionados] = useState<number[]>([]);
  const [formatoEmEdicao, setFormatoEmEdicao] = useState<FormatoSets | null>(null);
  const [sistemaEmEdicao, setSistemaEmEdicao] = useState<SistemaDisputa | null>(null);

  useEffect(() => {
    async function loadUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
      }
    }
    loadUser();
  }, []);

  const [data, setData] = useState<TorneioData>({
    nome: "",
    dataInicio: null,
    dataFim: null,
    local: "",
    endereco: "",
    numero: "",
    complemento: "",
    cidade: "",
    estado: "",
    descricaoCurta: "",
    descricaoLonga: "",
    fotoUri: null,
    categorias: [],
    vagasPorCategoria: "16",
    periodoInscricaoInicio: null,
    periodoInscricaoFim: null,
    formatosSets: [],
    sistemaDisputa: [],
    tiebreakTerceiro: true,
    taxaInscricaoSimples: "50",
    taxaInscricaoDuplas: "100",
    taxaInscricaoAmbos: "120",
    temCamiseta: false,
    tamanhosCamiseta: [],
    visibilidade: "publico",
    tipoInscricao: "livre",
    prazoPagamentoDias: "3",
    prazoEsperaDias: "1",
  });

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
    const ano = date.getUTCFullYear();
    const mes = String(date.getUTCMonth() + 1).padStart(2, "0");
    const dia = String(date.getUTCDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
  }

  function getNomeCategoria(cat: Categoria): string {
    if ("nivel" in cat) {
      // Categoria formatada
      const tipo = cat.tipo === "simples" ? "Simples" : "Duplas";
      const nivel = NIVEL_OPCOES.find((n) => n.value === cat.nivel)?.label || cat.nivel;
      const genero = GENERO_OPCOES.find((g) => g.value === cat.genero)?.label || cat.genero;
      return `${tipo} • ${nivel} • ${genero}`;
    } else {
      // Categoria customizada
      const tipo = cat.tipo === "simples" ? "Simples" : "Duplas";
      const genero = GENERO_OPCOES.find((g) => g.value === cat.genero)?.label || cat.genero;
      return `${tipo} • ${cat.nome} • ${genero}`;
    }
  }

  function adicionarCategoriasFormatadas() {
    if (nivelSelecionados.length === 0) {
      Alert.alert("Atenção", "Selecione pelo menos um nível");
      return;
    }

    const novasCategorias = nivelSelecionados.map((index) => ({
      tipo: novoTipoCategoria,
      nivel: NIVEL_OPCOES[index].value,
      genero: novoGeneroCategoria,
    }));

    // Verificar duplicatas
    const categoriaExistente = novasCategorias.some((novaCat) =>
      data.categorias.some(
        (cat) =>
          "nivel" in cat &&
          cat.tipo === novaCat.tipo &&
          cat.nivel === novaCat.nivel &&
          cat.genero === novaCat.genero
      )
    );

    if (categoriaExistente) {
      Alert.alert("Atenção", "Algumas categorias já foram adicionadas");
      return;
    }

    updateData("categorias", [...data.categorias, ...novasCategorias]);
    setNivelSelecionados([]);
    setShowModalCategoriasSelecionadas(false);
  }

  function adicionarCategoriaCustomizada() {
    if (!novaCategoria.trim()) {
      Alert.alert("Atenção", "Digite um nome para a categoria");
      return;
    }

    const novaId = Date.now().toString();
    const novaCategoria_: CategoriaCustomizada = {
      id: novaId,
      nome: novaCategoria.trim(),
      tipo: novoTipoCategoria,
      genero: novoGeneroCategoria,
    };

    updateData("categorias", [...data.categorias, novaCategoria_]);
    setNovaCategoria("");
    setShowModalCategoriaCustomizada(false);
  }

  function removerCategoria(index: number) {
    updateData(
      "categorias",
      data.categorias.filter((_, i) => i !== index)
    );
  }

  function adicionarFormatoSets(tipo: "melhor_1" | "melhor_3" | "super_tiebreak") {
    const novoFormato: FormatoSets = {
      id: Date.now().toString(),
      nome: FORMATO_SETS_OPCOES.find((f) => f.value === tipo)?.label || tipo,
      tipo,
      categoriasSelecionadas: [],
    };
    updateData("formatosSets", [...data.formatosSets, novoFormato]);
  }

  function removerFormatoSets(id: string) {
    updateData(
      "formatosSets",
      data.formatosSets.filter((f) => f.id !== id)
    );
  }

  function toggleCategoriaEmFormato(index: number) {
    if (!formatoEmEdicao) return;

    const novoFormato = { ...formatoEmEdicao };
    if (novoFormato.categoriasSelecionadas.includes(index)) {
      novoFormato.categoriasSelecionadas = novoFormato.categoriasSelecionadas.filter((i) => i !== index);
    } else {
      novoFormato.categoriasSelecionadas.push(index);
    }

    const novoFormatos = data.formatosSets.map((f) => (f.id === formatoEmEdicao.id ? novoFormato : f));
    updateData("formatosSets", novoFormatos);
    setFormatoEmEdicao(novoFormato);
  }

  function adicionarSistemaDisputa(tipo: "eliminatoria_simples" | "eliminatoria_dupla" | "round_robin" | "grupos_mata_mata") {
    const novoSistema: SistemaDisputa = {
      id: Date.now().toString(),
      nome: SISTEMA_DISPUTA_OPCOES.find((s) => s.value === tipo)?.label || tipo,
      tipo,
      categoriasSelecionadas: [],
    };
    updateData("sistemaDisputa", [...data.sistemaDisputa, novoSistema]);
  }

  function removerSistemaDisputa(id: string) {
    updateData(
      "sistemaDisputa",
      data.sistemaDisputa.filter((s) => s.id !== id)
    );
  }

  function toggleCategoriaEmSistema(index: number) {
    if (!sistemaEmEdicao) return;

    const novoSistema = { ...sistemaEmEdicao };
    if (novoSistema.categoriasSelecionadas.includes(index)) {
      novoSistema.categoriasSelecionadas = novoSistema.categoriasSelecionadas.filter((i) => i !== index);
    } else {
      novoSistema.categoriasSelecionadas.push(index);
    }

    const novosSistemas = data.sistemaDisputa.map((s) => (s.id === sistemaEmEdicao.id ? novoSistema : s));
    updateData("sistemaDisputa", novosSistemas);
    setSistemaEmEdicao(novoSistema);
  }

  function toggleTamanhoCamiseta(tamanho: string) {
    const novosTamanhos = data.tamanhosCamiseta.includes(tamanho)
      ? data.tamanhosCamiseta.filter((t) => t !== tamanho)
      : [...data.tamanhosCamiseta, tamanho];
    updateData("tamanhosCamiseta", novosTamanhos);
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

  async function uploadFoto(uri: string): Promise<string | null> {
    return await uploadImage(uri, "fotos", "torneios");
  }

  async function handleSubmit() {
    if (!data.nome.trim()) {
      Alert.alert("Atenção", "Nome do torneio é obrigatório");
      return;
    }

    if (!data.local.trim() || !data.cidade.trim() || !data.estado) {
      Alert.alert("Atenção", "Local, cidade e estado são obrigatórios");
      return;
    }

    if (!data.dataInicio || !data.dataFim) {
      Alert.alert("Atenção", "Datas de início e fim são obrigatórias");
      return;
    }

    if (data.categorias.length === 0) {
      Alert.alert("Atenção", "Adicione pelo menos uma categoria");
      return;
    }

    if (!isPremium) {
      setShowUpgradeModal(true);
      return;
    }

    try {
      setLoading(true);

      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }

      setUserId(user.id);

      const { data: empresa, error: empresaError } = await supabase
        .from("empresas")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (empresaError || !empresa) {
        Alert.alert("Erro", "Empresa não encontrada. Cadastre sua empresa primeiro.");
        return;
      }

      let fotoPath: string | null = null;
      if (data.fotoUri) {
        setUploadingPhoto(true);
        fotoPath = await uploadFoto(data.fotoUri);
        setUploadingPhoto(false);
      }

      const categoriasCombinadas: string[] = data.categorias.map((cat) => {
        if ("nivel" in cat) {
          return `${cat.genero}_${cat.tipo}_${cat.nivel}`;
        } else {
          // Formato: custom_{nome}_{tipo}_{genero}
          return `custom_${cat.nome}_${cat.tipo}_${cat.genero}`;
        }
      });

      const sistemaPrincipal = data.sistemaDisputa.length > 0 
        ? data.sistemaDisputa[0].tipo 
        : "eliminatoria_simples";

      const formatoPrincipal = data.formatosSets.length > 0 
        ? data.formatosSets[0].tipo 
        : "melhor_3";

      const { error, data: torneioData } = await supabase.from("torneios").insert({
        empresa_id: empresa.id,
        organizador_id: user.id,
        nome: data.nome.trim(),
        descricao: data.descricaoCurta.trim(),
        descricao_curta: data.descricaoCurta.trim(),
        descricao_longa: data.descricaoLonga.trim(),
        local: data.local.trim(),
        endereco: data.endereco,
        numero: data.numero,
        cidade: data.cidade,
        estado: data.estado.trim(),
        data_inicio: converterDataParaSQL(data.dataInicio),
        data_fim: converterDataParaSQL(data.dataFim),
        visibilidade: data.visibilidade,
        tipo_inscricao: data.tipoInscricao,
        inscricoes_abertas: true,
        max_inscritos_por_categoria: parseInt(data.vagasPorCategoria || "32"),
        categorias_aceitas: categoriasCombinadas,
        formato_eliminacao: sistemaPrincipal === "eliminatoria_dupla" ? "dupla" : "simples",
        formato_partida: formatoPrincipal === "melhor_1" ? "melhor_de_1" : formatoPrincipal === "melhor_3" ? "melhor_de_3" : "match_tiebreak",
        status: "inscricoes_abertas",
        config: {
          foto: fotoPath,
          periodo_inscricao_inicio: converterDataParaSQL(data.periodoInscricaoInicio),
          periodo_inscricao_fim: converterDataParaSQL(data.periodoInscricaoFim),
          taxa_inscricao_simples: parseFloat(data.taxaInscricaoSimples || "0"),
          taxa_inscricao_duplas: parseFloat(data.taxaInscricaoDuplas || "0"),
          taxa_inscricao_ambos: parseFloat(data.taxaInscricaoAmbos || "0"),
          prazo_pagamento_dias: parseInt(data.prazoPagamentoDias || "3"),
          prazo_espera_dias: parseInt(data.prazoEsperaDias || "1"),
          formatos_sets: data.formatosSets,
          sistemas_disputa: data.sistemaDisputa,
          tiebreak_terceiro: data.tiebreakTerceiro,
          tem_camiseta: data.temCamiseta,
          tamanhos_camiseta: data.tamanhosCamiseta,
        },
      });

      if (error) {
        console.error("Erro ao criar torneio:", error);
        Alert.alert("Erro", "Não foi possível criar o torneio");
        return;
      }

      const torneioId = (torneioData as any)?.[0]?.id || '';

      const { data: empresaData } = await supabase
        .from('empresas')
        .select('user_id')
        .eq('id', empresa.id)
        .single();

      if (empresaData?.user_id) {
        await notifyNewTournament([empresaData.user_id], data.nome, torneioId);
      }

      Alert.alert("Sucesso!", "Torneio criado com sucesso", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error) {
      console.error("Erro:", error);
      Alert.alert("Erro", "Ocorreu um erro ao criar o torneio");
    } finally {
      setLoading(false);
    }
  }

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Foto do Torneio</Text>
              <Text style={styles.helperText}>Tamanho sugerido: 1600x900px (16:9)</Text>
              <TouchableOpacity
                style={styles.photoContainer}
                onPress={selecionarFoto}
                disabled={uploadingPhoto}
              >
                {uploadingPhoto ? (
                  <ActivityIndicator size="large" color="#7D3CFF" />
                ) : data.fotoUri ? (
                  <Image source={{ uri: data.fotoUri }} style={styles.photo} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons name="camera-outline" size={40} color="#CCC" />
                    <Text style={styles.photoPlaceholderText}>Toque para adicionar foto</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Informações Básicas</Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nome do Torneio *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: +Tennis Open"
                  value={data.nome}
                  onChangeText={(value) => updateData("nome", value)}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Descrição Curta *</Text>
                <Text style={styles.helperText}>Aparece na lista de torneios (máx 100 caracteres)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Torneio aberto para todos os níveis"
                  value={data.descricaoCurta}
                  onChangeText={(value) => updateData("descricaoCurta", value)}
                  maxLength={100}
                />
                <Text style={styles.charCount}>{data.descricaoCurta.length}/100</Text>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Descrição Longa</Text>
                <Text style={styles.helperText}>Aparece na página do torneio</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Descreva detalhes do torneio..."
                  value={data.descricaoLonga}
                  onChangeText={(value) => updateData("descricaoLonga", value)}
                  multiline
                  numberOfLines={4}
                />
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Local do Torneio</Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Local/Nome do Clube *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Clube de Tênis XYZ"
                  value={data.local}
                  onChangeText={(value) => updateData("local", value)}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Endereço *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Rua das Flores"
                  value={data.endereco}
                  onChangeText={(value) => updateData("endereco", value)}
                />
              </View>

              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Número *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: 123"
                    value={data.numero}
                    onChangeText={(value) => updateData("numero", value)}
                  />
                </View>

                <View style={[styles.inputGroup, { flex: 2, marginLeft: 12 }]}>
                  <Text style={styles.label}>Complemento</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Apto 101"
                    value={data.complemento}
                    onChangeText={(value) => updateData("complemento", value)}
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 2 }]}>
                  <Text style={styles.label}>Cidade *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Rio de Janeiro"
                    value={data.cidade}
                    onChangeText={(value) => updateData("cidade", value)}
                  />
                </View>

                <View style={[styles.inputGroup, { flex: 1, marginLeft: 12 }]}>
                  <Text style={styles.label}>Estado *</Text>
                  <TouchableOpacity
                    style={styles.selectBox}
                    onPress={() => setShowModalEstado(true)}
                  >
                    <Text style={styles.selectText}>{data.estado || "Selecione"}</Text>
                    <Ionicons name="chevron-down" size={20} color="#666" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Datas do Torneio</Text>

              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Data Início *</Text>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setShowDatePicker("dataInicio")}
                  >
                    <Ionicons name="calendar-outline" size={20} color="#666" />
                    <Text style={styles.dateButtonText}>{formatarData(data.dataInicio) || "Selecionar"}</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.inputGroup, { flex: 1, marginLeft: 12 }]}>
                  <Text style={styles.label}>Data Fim *</Text>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setShowDatePicker("dataFim")}
                  >
                    <Ionicons name="calendar-outline" size={20} color="#666" />
                    <Text style={styles.dateButtonText}>{formatarData(data.dataFim) || "Selecionar"}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Inscrições Início</Text>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setShowDatePicker("inscricaoInicio")}
                  >
                    <Ionicons name="calendar-outline" size={20} color="#666" />
                    <Text style={styles.dateButtonText}>{formatarData(data.periodoInscricaoInicio) || "Selecionar"}</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.inputGroup, { flex: 1, marginLeft: 12 }]}>
                  <Text style={styles.label}>Inscrições Fim</Text>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setShowDatePicker("inscricaoFim")}
                  >
                    <Ionicons name="calendar-outline" size={20} color="#666" />
                    <Text style={styles.dateButtonText}>{formatarData(data.periodoInscricaoFim) || "Selecionar"}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Aviso: acesso premium 1h antes */}
              <View style={{
                flexDirection: 'row', alignItems: 'flex-start', gap: 8,
                backgroundColor: '#F5F0FF', borderRadius: 10,
                padding: 12, marginTop: 4
              }}>
                <Ionicons name="star" size={16} color="#7D3CFF" style={{ marginTop: 1 }} />
                <Text style={{ fontSize: 13, color: '#5B21B6', flex: 1, lineHeight: 18 }}>
                  <Text style={{ fontWeight: '700' }}>Acesso antecipado Premium:</Text>{' '}
                  usuários com plano Premium poderão se inscrever 1 hora antes da data de início das inscrições.
                </Text>
              </View>

              {/* Prazo de pagamento */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Prazo de Pagamento (dias)</Text>
                <Text style={styles.helperText}>
                  Após a inscrição confirmada, o atleta tem este prazo para realizar o pagamento via Pix. Quem não pagar dentro do prazo sai da chave automaticamente.
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 3"
                  value={data.prazoPagamentoDias}
                  onChangeText={(value) => updateData("prazoPagamentoDias", value)}
                  keyboardType="number-pad"
                />
              </View>

              {/* Prazo para lista de espera */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Prazo para Lista de Espera (dias)</Text>
                <Text style={styles.helperText}>
                  Quando uma vaga abrir por desistência ou não-pagamento, o próximo da lista de espera terá este prazo para pagar e confirmar sua vaga.
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 1"
                  value={data.prazoEsperaDias}
                  onChangeText={(value) => updateData("prazoEsperaDias", value)}
                  keyboardType="number-pad"
                />
              </View>
            </View>
          </>
        );

      case 2:
        return (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Categorias Padrão</Text>
              <Text style={styles.helperText}>Tipo → Níveis → Gênero</Text>

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[styles.toggleButton, novoTipoCategoria === "simples" && styles.toggleButtonActive]}
                  onPress={() => setNovoTipoCategoria("simples")}
                >
                  <Text style={[styles.toggleButtonText, novoTipoCategoria === "simples" && styles.toggleButtonTextActive]}>
                    Simples
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.toggleButton, novoTipoCategoria === "duplas" && styles.toggleButtonActive]}
                  onPress={() => setNovoTipoCategoria("duplas")}
                >
                  <Text style={[styles.toggleButtonText, novoTipoCategoria === "duplas" && styles.toggleButtonTextActive]}>
                    Duplas
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.selectBox}
                onPress={() => setShowModalCategoriasSelecionadas(true)}
              >
                <Text style={styles.selectText}>
                  {nivelSelecionados.length > 0 ? `${nivelSelecionados.length} nível(is) selecionado(s)` : "Selecionar Níveis"}
                </Text>
                <Ionicons name="chevron-down" size={20} color="#666" />
              </TouchableOpacity>

              <View style={[styles.row, { alignItems: "flex-end" }]}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Gênero</Text>
                  <TouchableOpacity
                    style={styles.selectBox}
                    onPress={() => setShowModalGenero(true)}
                  >
                    <Text style={styles.selectText}>
                      {GENERO_OPCOES.find((g) => g.value === novoGeneroCategoria)?.label}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#666" />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[styles.addButton, { flex: 1, marginLeft: 12, marginBottom: 0 }]}
                  onPress={adicionarCategoriasFormatadas}
                >
                  <Ionicons name="add-circle" size={20} color="#FFF" />
                  <Text style={styles.addButtonText}>Adicionar</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Categorias Customizadas</Text>
              <Text style={styles.helperText}>Nome → Tipo → Gênero</Text>

              <TouchableOpacity
                style={styles.addButton}
                onPress={() => setShowModalCategoriaCustomizada(true)}
              >
                <Ionicons name="add-circle" size={20} color="#FFF" />
                <Text style={styles.addButtonText}>Criar Categoria Customizada</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Categorias Adicionadas</Text>

              {data.categorias.length > 0 ? (
                <View style={styles.categoriasList}>
                  {data.categorias.map((cat, index) => (
                    <View key={index} style={styles.categoriaItem}>
                      <Text style={styles.categoriaItemText}>{getNomeCategoria(cat)}</Text>
                      <TouchableOpacity onPress={() => removerCategoria(index)}>
                        <Ionicons name="close-circle" size={20} color="#FF6B6B" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.emptyText}>Nenhuma categoria adicionada ainda</Text>
              )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Vagas por Categoria</Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Número de Vagas</Text>
                <Text style={styles.helperText}>Cada categoria terá este número de vagas</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 16"
                  value={data.vagasPorCategoria}
                  onChangeText={(value) => updateData("vagasPorCategoria", value)}
                  keyboardType="number-pad"
                />
              </View>

            </View>
          </>
        );

      case 3:
        return (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Formato de Sets</Text>
              <Text style={styles.helperText}>Selecione um formato e depois as categorias que o usarão</Text>

              {FORMATO_SETS_OPCOES.map((formato) => (
                <TouchableOpacity
                  key={formato.value}
                  style={styles.optionCard}
                  onPress={() => adicionarFormatoSets(formato.value as any)}
                >
                  <View style={styles.optionCardContent}>
                    <Text style={styles.optionCardTitle}>{formato.label}</Text>
                    <Text style={styles.optionCardDesc}>{formato.desc}</Text>
                  </View>
                  <Ionicons name="add-circle" size={24} color="#7D3CFF" />
                </TouchableOpacity>
              ))}

              {data.formatosSets.length > 0 && (
                <View style={styles.formatosList}>
                  {data.formatosSets.map((fmt) => (
                    <View key={fmt.id} style={styles.formatoItem}>
                      <View style={styles.formatoHeader}>
                        <Text style={styles.formatoTitle}>{fmt.nome}</Text>
                        <TouchableOpacity onPress={() => removerFormatoSets(fmt.id)}>
                          <Ionicons name="close-circle" size={20} color="#FF6B6B" />
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        style={styles.selectCategoriesButton}
                        onPress={() => {
                          setFormatoEmEdicao(fmt);
                          setShowModalFormatoCategoria(true);
                        }}
                      >
                        <Text style={styles.selectCategoriesButtonText}>
                          {fmt.categoriasSelecionadas.length > 0
                            ? `${fmt.categoriasSelecionadas.length} categoria(s) selecionada(s)`
                            : "Selecionar Categorias"}
                        </Text>
                        <Ionicons name="chevron-forward" size={20} color="#7D3CFF" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.checkboxRow}>
                <TouchableOpacity
                  style={[styles.checkbox, data.tiebreakTerceiro && styles.checkboxActive]}
                  onPress={() => updateData("tiebreakTerceiro", !data.tiebreakTerceiro)}
                >
                  {data.tiebreakTerceiro && <Ionicons name="checkmark" size={16} color="#FFF" />}
                </TouchableOpacity>
                <Text style={styles.checkboxLabel}>Tiebreak no Terceiro Set</Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Sistema de Disputa</Text>
              <Text style={styles.helperText}>Selecione um sistema e depois as categorias que o usarão</Text>

              {SISTEMA_DISPUTA_OPCOES.map((sistema) => (
                <TouchableOpacity
                  key={sistema.value}
                  style={styles.optionCard}
                  onPress={() => adicionarSistemaDisputa(sistema.value as any)}
                >
                  <View style={styles.optionCardContent}>
                    <Text style={styles.optionCardTitle}>{sistema.label}</Text>
                    <Text style={styles.optionCardDesc}>{sistema.desc}</Text>
                  </View>
                  <Ionicons name="add-circle" size={24} color="#7D3CFF" />
                </TouchableOpacity>
              ))}

              {data.sistemaDisputa.length > 0 && (
                <View style={styles.sistemasList}>
                  {data.sistemaDisputa.map((sis) => (
                    <View key={sis.id} style={styles.sistemaItem}>
                      <View style={styles.sistemaHeader}>
                        <Text style={styles.sistemaTitle}>{sis.nome}</Text>
                        <TouchableOpacity onPress={() => removerSistemaDisputa(sis.id)}>
                          <Ionicons name="close-circle" size={20} color="#FF6B6B" />
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        style={styles.selectCategoriesButton}
                        onPress={() => {
                          setSistemaEmEdicao(sis);
                          setShowModalSistemaCategoria(true);
                        }}
                      >
                        <Text style={styles.selectCategoriesButtonText}>
                          {sis.categoriasSelecionadas.length > 0
                            ? `${sis.categoriasSelecionadas.length} categoria(s) selecionada(s)`
                            : "Selecionar Categorias"}
                        </Text>
                        <Ionicons name="chevron-forward" size={20} color="#7D3CFF" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </>
        );

      case 4:
        return (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Taxas de Inscrição</Text>

              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Simples (R$)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0.00"
                    value={data.taxaInscricaoSimples}
                    onChangeText={(value) => updateData("taxaInscricaoSimples", value)}
                    keyboardType="decimal-pad"
                  />
                </View>

                <View style={[styles.inputGroup, { flex: 1, marginLeft: 12 }]}>
                  <Text style={styles.label}>Duplas (R$)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0.00"
                    value={data.taxaInscricaoDuplas}
                    onChangeText={(value) => updateData("taxaInscricaoDuplas", value)}
                    keyboardType="decimal-pad"
                  />
                </View>

                <View style={[styles.inputGroup, { flex: 1, marginLeft: 12 }]}>
                  <Text style={styles.label}>Ambos (R$)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0.00"
                    value={data.taxaInscricaoAmbos}
                    onChangeText={(value) => updateData("taxaInscricaoAmbos", value)}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Camiseta</Text>
              <Text style={styles.helperText}>Se a camiseta for tamanho único, não é necessário marcar nenhum tamanho. Marque os tamanhos apenas se houver diferentes opções disponíveis.</Text>

              <View style={styles.checkboxRow}>
                <TouchableOpacity
                  style={[styles.checkbox, data.temCamiseta && styles.checkboxActive]}
                  onPress={() => updateData("temCamiseta", !data.temCamiseta)}
                >
                  {data.temCamiseta && <Ionicons name="checkmark" size={16} color="#FFF" />}
                </TouchableOpacity>
                <Text style={styles.checkboxLabel}>Haverá distribuição de camiseta?</Text>
              </View>

              {data.temCamiseta && (
                <View style={styles.tamanhosList}>
                  <Text style={styles.label}>Tamanhos Disponíveis</Text>

                  <View style={styles.tamanhoGrid}>
                    {TAMANHOS_CAMISETA.map((tamanho) => (
                      <TouchableOpacity
                        key={tamanho}
                        style={[
                          styles.tamanhoChip,
                          data.tamanhosCamiseta.includes(tamanho) && styles.tamanhoChipActive,
                        ]}
                        onPress={() => toggleTamanhoCamiseta(tamanho)}
                      >
                        <Text style={[
                          styles.tamanhoChipText,
                          data.tamanhosCamiseta.includes(tamanho) && styles.tamanhoChipTextActive,
                        ]}>
                          {tamanho}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Configurações</Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Visibilidade</Text>
                <Text style={styles.helperText}>
                  <Text style={{ fontWeight: '700' }}>Público:</Text> qualquer usuário pode acessar e se inscrever no torneio.{' '}
                  <Text style={{ fontWeight: '700' }}>Privado:</Text> só pode acessar após pedir solicitação e ter o acesso liberado pelo organizador. Ideal para clubes e condomínios.
                </Text>
                <View style={styles.row}>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      data.visibilidade === "publico" && styles.toggleButtonActive,
                    ]}
                    onPress={() => updateData("visibilidade", "publico")}
                  >
                    <Text style={[
                      styles.toggleButtonText,
                      data.visibilidade === "publico" && styles.toggleButtonTextActive,
                    ]}>
                      Público
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      data.visibilidade === "privado" && styles.toggleButtonActive,
                    ]}
                    onPress={() => updateData("visibilidade", "privado")}
                  >
                    <Text style={[
                      styles.toggleButtonText,
                      data.visibilidade === "privado" && styles.toggleButtonTextActive,
                    ]}>
                      Privado
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Tipo de Inscrição</Text>
                <Text style={styles.helperText}>
                  <Text style={{ fontWeight: '700' }}>Livre:</Text> o usuário pode se inscrever em qualquer categoria.{' '}
                  <Text style={{ fontWeight: '700' }}>Por ELO:</Text> o usuário só pode se inscrever na categoria correspondente à sua pontuação ELO, ou em categorias acima. Categorias abaixo somente após permissão do organizador.
                </Text>
                <View style={styles.row}>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      data.tipoInscricao === "livre" && styles.toggleButtonActive,
                    ]}
                    onPress={() => updateData("tipoInscricao", "livre")}
                  >
                    <Text style={[
                      styles.toggleButtonText,
                      data.tipoInscricao === "livre" && styles.toggleButtonTextActive,
                    ]}>
                      Livre
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      data.tipoInscricao === "por_elo" && styles.toggleButtonActive,
                    ]}
                    onPress={() => updateData("tipoInscricao", "por_elo")}
                  >
                    <Text style={[
                      styles.toggleButtonText,
                      data.tipoInscricao === "por_elo" && styles.toggleButtonTextActive,
                    ]}>
                      Por ELO
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader title={`Criar Torneio - ${currentStep}/4`} showBack />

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
          <View style={{ height: 100 }} />
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.button, currentStep === 1 && styles.buttonDisabled]}
              onPress={() => setCurrentStep((prev) => (prev > 1 ? (prev - 1) as Step : prev))}
              disabled={currentStep === 1}
            >
              <Ionicons name="chevron-back" size={20} color={currentStep === 1 ? "#CCC" : "#7D3CFF"} />
              <Text style={[styles.buttonText, currentStep === 1 && styles.buttonTextDisabled]}>
                Anterior
              </Text>
            </TouchableOpacity>

            {currentStep < 4 ? (
              <TouchableOpacity
                style={styles.button}
                onPress={() => setCurrentStep((prev) => (prev < 4 ? (prev + 1) as Step : prev))}
              >
                <Text style={styles.buttonText}>Próximo</Text>
                <Ionicons name="chevron-forward" size={20} color="#7D3CFF" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.button, styles.saveButton]}
                onPress={handleSubmit}
                disabled={loading}
              >
                <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                <Text style={[styles.buttonText, styles.saveButtonText]}>
                  {loading ? "Criando..." : "Criar Torneio"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      {showDatePicker && (
        <DateTimePicker
          value={
            showDatePicker === "dataInicio"
              ? data.dataInicio || new Date()
              : showDatePicker === "dataFim"
              ? data.dataFim || new Date()
              : showDatePicker === "inscricaoInicio"
              ? data.periodoInscricaoInicio || new Date()
              : data.periodoInscricaoFim || new Date()
          }
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShowDatePicker(null);
            if (selectedDate) {
              if (showDatePicker === "dataInicio") updateData("dataInicio", selectedDate);
              else if (showDatePicker === "dataFim") updateData("dataFim", selectedDate);
              else if (showDatePicker === "inscricaoInicio") updateData("periodoInscricaoInicio", selectedDate);
              else if (showDatePicker === "inscricaoFim") updateData("periodoInscricaoFim", selectedDate);
            }
          }}
        />
      )}

      <ModalPicker
        visible={showModalEstado}
        title="Selecione o Estado"
        options={ESTADOS_BRASIL.map((estado) => ({ label: estado, value: estado }))}
        onSelect={(value) => updateData("estado", value)}
        onClose={() => setShowModalEstado(false)}
      />

      <ModalMultiSelect
        visible={showModalCategoriasSelecionadas}
        title="Selecione os Níveis"
              items={NIVEL_OPCOES.map((nivel, index) => ({ label: nivel.label, index }))}
        selectedIndexes={nivelSelecionados}
                onToggle={(index) => {
                  const nivelValue = NIVEL_OPCOES[index].value;
                  setNivelSelecionados((prev) =>
                    prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
                  );
                }}
        onClose={() => setShowModalCategoriasSelecionadas(false)}
      />

      <ModalPicker
        visible={showModalGenero}
        title="Selecione o Gênero"
        options={GENERO_OPCOES}
        onSelect={(value) => setNovoGeneroCategoria(value as any)}
        onClose={() => setShowModalGenero(false)}
      />

      <Modal visible={showModalCategoriaCustomizada} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Criar Categoria Customizada</Text>
              <TouchableOpacity onPress={() => setShowModalCategoriaCustomizada(false)}>
                <Ionicons name="close" size={24} color="#1F2937" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nome da Categoria</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Principiante"
                  value={novaCategoria}
                  onChangeText={setNovaCategoria}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Tipo</Text>
                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={[styles.toggleButton, novoTipoCategoria === "simples" && styles.toggleButtonActive]}
                    onPress={() => setNovoTipoCategoria("simples")}
                  >
                    <Text style={[styles.toggleButtonText, novoTipoCategoria === "simples" && styles.toggleButtonTextActive]}>
                      Simples
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.toggleButton, novoTipoCategoria === "duplas" && styles.toggleButtonActive]}
                    onPress={() => setNovoTipoCategoria("duplas")}
                  >
                    <Text style={[styles.toggleButtonText, novoTipoCategoria === "duplas" && styles.toggleButtonTextActive]}>
                      Duplas
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Gênero</Text>
                <TouchableOpacity
                  style={styles.selectBox}
                  onPress={() => setShowModalGenero(true)}
                >
                  <Text style={styles.selectText}>
                    {GENERO_OPCOES.find((g) => g.value === novoGeneroCategoria)?.label}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#666" />
                </TouchableOpacity>
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.modalCloseButton} onPress={adicionarCategoriaCustomizada}>
              <Text style={styles.modalCloseButtonText}>Adicionar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {formatoEmEdicao && (
        <Modal visible={showModalFormatoCategoria} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Selecionar Categorias para {formatoEmEdicao.nome}</Text>
                <TouchableOpacity onPress={() => {
                  setShowModalFormatoCategoria(false);
                  setFormatoEmEdicao(null);
                }}>
                  <Ionicons name="close" size={24} color="#1F2937" />
                </TouchableOpacity>
              </View>

              <View style={styles.modalSelectAllButton}>
                <TouchableOpacity
                  style={styles.selectAllButton}
                  onPress={() => {
                    if (!formatoEmEdicao) return;
                    const novoFormato = { ...formatoEmEdicao };
                    if (novoFormato.categoriasSelecionadas.length === data.categorias.length) {
                      novoFormato.categoriasSelecionadas = [];
                    } else {
                      novoFormato.categoriasSelecionadas = data.categorias.map((_, i) => i);
                    }
                    const novoFormatos = data.formatosSets.map((f) => (f.id === formatoEmEdicao.id ? novoFormato : f));
                    updateData("formatosSets", novoFormatos);
                    setFormatoEmEdicao(novoFormato);
                  }}
                >
                  <Text style={styles.selectAllButtonText}>
                    {formatoEmEdicao.categoriasSelecionadas.length === data.categorias.length ? "Desmarcar Todos" : "Marcar Todos"}
                  </Text>
                </TouchableOpacity>
              </View>

              <FlatList
                data={data.categorias}
                keyExtractor={(_, index) => index.toString()}
                renderItem={({ item, index }) => {
                  const jaUsadaEmOutroFormato = data.formatosSets.some(
                    (f) => f.id !== formatoEmEdicao.id && f.categoriasSelecionadas.includes(index)
                  );
                  return (
                    <TouchableOpacity
                      style={[styles.modalCheckboxRow, jaUsadaEmOutroFormato && styles.modalCheckboxRowDisabled]}
                      onPress={() => !jaUsadaEmOutroFormato && toggleCategoriaEmFormato(index)}
                      disabled={jaUsadaEmOutroFormato}
                    >
                      <View style={[
                        styles.checkbox,
                        formatoEmEdicao.categoriasSelecionadas.includes(index) && styles.checkboxActive,
                        jaUsadaEmOutroFormato && styles.checkboxDisabled
                      ]}>
                        {formatoEmEdicao.categoriasSelecionadas.includes(index) && <Ionicons name="checkmark" size={16} color="#FFF" />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.modalCheckboxText, jaUsadaEmOutroFormato && styles.modalCheckboxTextDisabled]}>
                          {getNomeCategoria(item)}
                        </Text>
                        {jaUsadaEmOutroFormato && (
                          <Text style={styles.modalCheckboxSubtext}>Já usada em outro formato</Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />

              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => {
                  setShowModalFormatoCategoria(false);
                  setFormatoEmEdicao(null);
                }}
              >
                <Text style={styles.modalCloseButtonText}>Pronto</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {sistemaEmEdicao && (
        <Modal visible={showModalSistemaCategoria} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Selecionar Categorias para {sistemaEmEdicao.nome}</Text>
                <TouchableOpacity onPress={() => {
                  setShowModalSistemaCategoria(false);
                  setSistemaEmEdicao(null);
                }}>
                  <Ionicons name="close" size={24} color="#1F2937" />
                </TouchableOpacity>
              </View>

              <View style={styles.modalSelectAllButton}>
                <TouchableOpacity
                  style={styles.selectAllButton}
                  onPress={() => {
                    if (!sistemaEmEdicao) return;
                    const novoSistema = { ...sistemaEmEdicao };
                    if (novoSistema.categoriasSelecionadas.length === data.categorias.length) {
                      novoSistema.categoriasSelecionadas = [];
                    } else {
                      novoSistema.categoriasSelecionadas = data.categorias.map((_, i) => i);
                    }
                    const novosSistemas = data.sistemaDisputa.map((s) => (s.id === sistemaEmEdicao.id ? novoSistema : s));
                    updateData("sistemaDisputa", novosSistemas);
                    setSistemaEmEdicao(novoSistema);
                  }}
                >
                  <Text style={styles.selectAllButtonText}>
                    {sistemaEmEdicao.categoriasSelecionadas.length === data.categorias.length ? "Desmarcar Todos" : "Marcar Todos"}
                  </Text>
                </TouchableOpacity>
              </View>

              <FlatList
                data={data.categorias}
                keyExtractor={(_, index) => index.toString()}
                renderItem={({ item, index }) => {
                  const jaUsadaEmOutroSistema = data.sistemaDisputa.some(
                    (s) => s.id !== sistemaEmEdicao.id && s.categoriasSelecionadas.includes(index)
                  );
                  return (
                    <TouchableOpacity
                      style={[styles.modalCheckboxRow, jaUsadaEmOutroSistema && styles.modalCheckboxRowDisabled]}
                      onPress={() => !jaUsadaEmOutroSistema && toggleCategoriaEmSistema(index)}
                      disabled={jaUsadaEmOutroSistema}
                    >
                      <View style={[
                        styles.checkbox,
                        sistemaEmEdicao.categoriasSelecionadas.includes(index) && styles.checkboxActive,
                        jaUsadaEmOutroSistema && styles.checkboxDisabled
                      ]}>
                        {sistemaEmEdicao.categoriasSelecionadas.includes(index) && <Ionicons name="checkmark" size={16} color="#FFF" />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.modalCheckboxText, jaUsadaEmOutroSistema && styles.modalCheckboxTextDisabled]}>
                          {getNomeCategoria(item)}
                        </Text>
                        {jaUsadaEmOutroSistema && (
                          <Text style={styles.modalCheckboxSubtext}>Já usada em outro sistema</Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />

              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => {
                  setShowModalSistemaCategoria(false);
                  setSistemaEmEdicao(null);
                }}
              >
                <Text style={styles.modalCloseButtonText}>Pronto</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      <UpgradeModal visible={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  helperText: {
    fontSize: 12,
    color: "#9CA3AF",
    marginBottom: 8,
  },
  charCount: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 4,
    textAlign: "right",
  },
  emptyText: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
    paddingVertical: 16,
  },
  photoContainer: {
    width: "100%",
    height: 200,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
  },
  photo: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  photoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  photoPlaceholderText: {
    marginTop: 8,
    fontSize: 14,
    color: "#9CA3AF",
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: "#1F2937",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  selectBox: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  selectText: {
    fontSize: 16,
    color: "#1F2937",
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 8,
  },
  dateButtonText: {
    fontSize: 16,
    color: "#1F2937",
  },
  addButton: {
    backgroundColor: "#7D3CFF",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  addButtonText: {
    color: "#FFF",
    fontWeight: "600",
    fontSize: 14,
  },
  categoriasList: {
    gap: 8,
  },
  categoriaItem: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderLeftWidth: 4,
    borderLeftColor: "#7D3CFF",
  },
  categoriaItemText: {
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "500",
  },
  optionCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  optionCardContent: {
    flex: 1,
  },
  optionCardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  optionCardDesc: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  formatosList: {
    gap: 12,
    marginTop: 16,
  },
  formatoItem: {
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#7D3CFF",
  },
  formatoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  formatoTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  selectCategoriesButton: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  selectCategoriesButtonText: {
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "500",
  },
  sistemasList: {
    gap: 12,
    marginTop: 16,
  },
  sistemaItem: {
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#7D3CFF",
  },
  sistemaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sistemaTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 16,
    marginBottom: 16,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  checkboxLabel: {
    fontSize: 16,
    color: "#1F2937",
    fontWeight: "500",
  },
  tamanhosList: {
    marginTop: 16,
  },
  tamanhoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  tamanhoChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    width: "30%",
    alignItems: "center",
  },
  tamanhoChipActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  tamanhoChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  tamanhoChipTextActive: {
    color: "#FFF",
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    alignItems: "center",
  },
  toggleButtonActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  toggleButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  toggleButtonTextActive: {
    color: "#FFF",
  },
  footer: {
    padding: 16,
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  button: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6",
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#7D3CFF",
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.5,
    borderColor: "#CCC",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  buttonTextDisabled: {
    color: "#CCC",
  },
  saveButton: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  saveButtonText: {
    color: "#FFF",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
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
  modalOption: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  modalOptionText: {
    fontSize: 16,
    color: "#1F2937",
  },
  modalCheckboxRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  modalCheckboxText: {
    fontSize: 16,
    color: "#1F2937",
    marginLeft: 12,
  },
  modalCloseButton: {
    backgroundColor: "#7D3CFF",
    paddingVertical: 12,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  modalCloseButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  modalSelectAllButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  selectAllButton: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#7D3CFF",
  },
  selectAllButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
    textAlign: "center",
  },
  modalCheckboxRowDisabled: {
    opacity: 0.5,
  },
  checkboxDisabled: {
    opacity: 0.5,
    borderColor: "#CCC",
  },
  modalCheckboxTextDisabled: {
    color: "#9CA3AF",
  },
  modalCheckboxSubtext: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 2,
  },
});
