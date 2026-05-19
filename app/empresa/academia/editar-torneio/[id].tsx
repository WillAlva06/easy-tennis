// app/empresa/academia/editar-torneio/[id].tsx - VERSÃO COMPLETA COM MESMO FORMATO DE CRIAR
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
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
  Modal,
  FlatList,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import AppHeader from "../../../../components/AppHeader";
import { supabase } from "../../../../lib/supabase";
import { uploadImage } from "../../../../lib/uploadImage";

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

export default function EditarTorneioScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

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

  useEffect(() => {
    carregarTorneio();
  }, [id]);

  async function carregarTorneio() {
    try {
      setLoading(true);
      const torneioId = Array.isArray(id) ? id[0] : id;

      const { data: torneio, error } = await supabase
        .from("torneios")
        .select("*")
        .eq("id", torneioId)
        .single();

      if (error) {
        Alert.alert("Erro", "Não foi possível carregar o torneio");
        router.back();
        return;
      }

      // Converter categorias de string para objeto
      const categoriasConvertidas: Categoria[] = torneio.categorias_aceitas.map((cat: string) => {
        if (cat.startsWith("custom_")) {
          const partes = cat.replace("custom_", "").split("_");
          const genero = partes[partes.length - 1];
          const tipo = partes[partes.length - 2];
          const nome = partes.slice(0, -2).join("_");
          return { id: cat, nome, tipo: tipo as "simples" | "duplas", genero: genero as "masculino" | "feminino" | "misto" };
        } else {
          const partes = cat.split("_");
          return {
            genero: partes[0] as "masculino" | "feminino" | "misto",
            tipo: partes[1] as "simples" | "duplas",
            nivel: partes.slice(2).join("_"),
          };
        }
      });

      const config = typeof torneio.config === "string" ? JSON.parse(torneio.config) : torneio.config;

      setData({
        nome: torneio.nome || "",
        dataInicio: torneio.data_inicio ? new Date(torneio.data_inicio + "T00:00:00Z") : null,
        dataFim: torneio.data_fim ? new Date(torneio.data_fim + "T00:00:00Z") : null,
        local: torneio.local || "",
        endereco: torneio.endereco || "",
        numero: torneio.numero || "",
        complemento: torneio.complemento || "",
        cidade: torneio.cidade || "",
        estado: torneio.estado || "",
        descricaoCurta: torneio.descricao_curta || "",
        descricaoLonga: torneio.descricao_longa || "",
        fotoUri: config?.foto || null,
        categorias: categoriasConvertidas,
        vagasPorCategoria: String(torneio.max_inscritos_por_categoria || "16"),
        periodoInscricaoInicio: config?.periodo_inscricao_inicio ? new Date(config.periodo_inscricao_inicio + "T00:00:00Z") : null,
        periodoInscricaoFim: config?.periodo_inscricao_fim ? new Date(config.periodo_inscricao_fim + "T00:00:00Z") : null,
        formatosSets: config?.formatos_sets || [],
        sistemaDisputa: config?.sistemas_disputa || [],
        tiebreakTerceiro: config?.tiebreak_terceiro || false,
        taxaInscricaoSimples: String(config?.taxa_inscricao_simples || "50"),
        taxaInscricaoDuplas: String(config?.taxa_inscricao_duplas || "100"),
        taxaInscricaoAmbos: String(config?.taxa_inscricao_ambos || "120"),
        temCamiseta: config?.tem_camiseta || false,
        tamanhosCamiseta: config?.tamanhos_camiseta || [],
        visibilidade: torneio.visibilidade || "publico",
        tipoInscricao: torneio.tipo_inscricao || "livre",
        prazoPagamentoDias: String(config?.prazo_pagamento_dias || "3"),
        prazoEsperaDias: String(config?.prazo_espera_dias || "1"),
      });
    } catch (error) {
      console.error(error);
      Alert.alert("Erro", "Não foi possível carregar o torneio");
      router.back();
    } finally {
      setLoading(false);
    }
  }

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
      const tipo = cat.tipo === "simples" ? "Simples" : "Duplas";
      const nivel = NIVEL_OPCOES.find((n) => n.value === cat.nivel)?.label || cat.nivel;
      const genero = GENERO_OPCOES.find((g) => g.value === cat.genero)?.label || cat.genero;
      return `${tipo} • ${nivel} • ${genero}`;
    } else {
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

  async function handleSalvar() {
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

    try {
      setSaving(true);
      const torneioId = Array.isArray(id) ? id[0] : id;

      let fotoPath = data.fotoUri;
      if (data.fotoUri && data.fotoUri.startsWith("file://")) {
        setUploadingPhoto(true);
        fotoPath = await uploadFoto(data.fotoUri);
        setUploadingPhoto(false);
      }

      const categoriasCombinadas: string[] = data.categorias.map((cat) => {
        if ("nivel" in cat) {
          return `${cat.genero}_${cat.tipo}_${cat.nivel}`;
        } else {
          return `custom_${cat.nome}_${cat.tipo}_${cat.genero}`;
        }
      });

      const sistemaPrincipal = data.sistemaDisputa.length > 0 
        ? data.sistemaDisputa[0].tipo 
        : "eliminatoria_simples";

      const formatoPrincipal = data.formatosSets.length > 0 
        ? data.formatosSets[0].tipo 
        : "melhor_3";

      const { error } = await supabase
        .from("torneios")
        .update({
          nome: data.nome.trim(),
          descricao: data.descricaoCurta.trim(),
          descricao_curta: data.descricaoCurta.trim(),
          descricao_longa: data.descricaoLonga.trim(),
          local: data.local.trim(),
          endereco: data.endereco,
          numero: data.numero,
          complemento: data.complemento,
          cidade: data.cidade,
          estado: data.estado.trim(),
          data_inicio: converterDataParaSQL(data.dataInicio),
          data_fim: converterDataParaSQL(data.dataFim),
          visibilidade: data.visibilidade,
          tipo_inscricao: data.tipoInscricao,
          max_inscritos_por_categoria: parseInt(data.vagasPorCategoria || "16"),
          categorias_aceitas: categoriasCombinadas,
          formato_eliminacao: sistemaPrincipal === "eliminatoria_dupla" ? "dupla" : "simples",
          formato_partida: formatoPrincipal === "melhor_1" ? "melhor_de_1" : formatoPrincipal === "melhor_3" ? "melhor_de_3" : "match_tiebreak",
          config: {
            foto: fotoPath,
            periodo_inscricao_inicio: converterDataParaSQL(data.periodoInscricaoInicio),
            periodo_inscricao_fim: converterDataParaSQL(data.periodoInscricaoFim),
            taxa_inscricao_simples: parseFloat(data.taxaInscricaoSimples || "0"),
            taxa_inscricao_duplas: parseFloat(data.taxaInscricaoDuplas || "0"),
            taxa_inscricao_ambos: parseFloat(data.taxaInscricaoAmbos || "0"),
            formatos_sets: data.formatosSets,
            sistemas_disputa: data.sistemaDisputa,
            tiebreak_terceiro: data.tiebreakTerceiro,
            tem_camiseta: data.temCamiseta,
            tamanhos_camiseta: data.tamanhosCamiseta,
            prazo_pagamento_dias: parseInt(data.prazoPagamentoDias || "3"),
            prazo_espera_dias: parseInt(data.prazoEsperaDias || "1"),
          },
        })
        .eq("id", torneioId);

      if (error) {
        console.error("Erro ao atualizar torneio:", error);
        Alert.alert("Erro", "Não foi possível atualizar o torneio");
        return;
      }

      Alert.alert("Sucesso", "Torneio atualizado com sucesso!", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      console.error(error);
      Alert.alert("Erro", "Não foi possível atualizar o torneio");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Editar Torneio" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Editar Torneio" showBack />

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.content}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* STEP 1: Informações Básicas */}
          {currentStep === 1 && (
            <View style={styles.stepContainer}>
              <Text style={styles.stepTitle}>Informações Básicas</Text>

              {/* Foto */}
              <TouchableOpacity style={styles.fotoContainer} onPress={selecionarFoto} disabled={uploadingPhoto}>
                {data.fotoUri ? (
                  <Image source={{ uri: data.fotoUri }} style={styles.fotoPreview} />
                ) : (
                  <View style={styles.fotoPlaceholder}>
                    <Ionicons name="image-outline" size={40} color="#7D3CFF" />
                    <Text style={styles.fotoText}>Toque para adicionar foto</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Nome */}
              <Text style={styles.label}>Nome do Torneio *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: +Tennis Open 2026"
                value={data.nome}
                onChangeText={(text) => updateData("nome", text)}
              />

              {/* Descrição Curta */}
              <Text style={styles.label}>Descrição Curta *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Breve descrição do torneio"
                value={data.descricaoCurta}
                onChangeText={(text) => updateData("descricaoCurta", text)}
                multiline
                numberOfLines={3}
              />

              {/* Descrição Longa */}
              <Text style={styles.label}>Descrição Longa</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Descrição detalhada do torneio"
                value={data.descricaoLonga}
                onChangeText={(text) => updateData("descricaoLonga", text)}
                multiline
                numberOfLines={4}
              />

              {/* Local */}
              <Text style={styles.label}>Local *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Novo Rio Country Clube"
                value={data.local}
                onChangeText={(text) => updateData("local", text)}
              />

              {/* Endereço */}
              <Text style={styles.label}>Endereço *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Avenida Miguel Antônio Fernandes"
                value={data.endereco}
                onChangeText={(text) => updateData("endereco", text)}
              />

              {/* Número */}
              <Text style={styles.label}>Número *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 15"
                value={data.numero}
                onChangeText={(text) => updateData("numero", text)}
              />

              {/* Complemento */}
              <Text style={styles.label}>Complemento</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Sala 101"
                value={data.complemento}
                onChangeText={(text) => updateData("complemento", text)}
              />

              {/* Cidade */}
              <Text style={styles.label}>Cidade *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Rio de Janeiro"
                value={data.cidade}
                onChangeText={(text) => updateData("cidade", text)}
              />

              {/* Estado */}
              <Text style={styles.label}>Estado *</Text>
              <TouchableOpacity
                style={styles.dropdownButton}
                onPress={() => setShowModalEstado(true)}
              >
                <Text style={styles.dropdownButtonText}>{data.estado || "Selecione um estado"}</Text>
                <Ionicons name="chevron-down" size={20} color="#7D3CFF" />
              </TouchableOpacity>

              <ModalPicker
                visible={showModalEstado}
                title="Selecione o Estado"
                options={ESTADOS_BRASIL.map((estado) => ({ label: estado, value: estado }))}
                onSelect={(estado) => updateData("estado", estado)}
                onClose={() => setShowModalEstado(false)}
              />

              {/* Datas */}
              <Text style={styles.label}>Data de Início *</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker("dataInicio")}
              >
                <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                <Text style={styles.dateButtonText}>{formatarData(data.dataInicio)}</Text>
              </TouchableOpacity>

              <Text style={styles.label}>Data de Fim *</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker("dataFim")}
              >
                <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                <Text style={styles.dateButtonText}>{formatarData(data.dataFim)}</Text>
              </TouchableOpacity>

              {/* Datas de Inscrição */}
              <Text style={[styles.label, { marginTop: 20 }]}>Inscrições — Início</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker("inscricaoInicio")}
              >
                <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                <Text style={styles.dateButtonText}>
                  {data.periodoInscricaoInicio ? formatarData(data.periodoInscricaoInicio) : "Selecionar data"}
                </Text>
              </TouchableOpacity>

              <Text style={styles.label}>Inscrições — Fim</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker("inscricaoFim")}
              >
                <Ionicons name="calendar-outline" size={20} color="#7D3CFF" />
                <Text style={styles.dateButtonText}>
                  {data.periodoInscricaoFim ? formatarData(data.periodoInscricaoFim) : "Selecionar data"}
                </Text>
              </TouchableOpacity>

              {/* Aviso Premium */}
              <View style={{ backgroundColor: "#EDE9FE", borderRadius: 10, padding: 12, marginTop: 12 }}>
                <Text style={{ fontSize: 13, color: "#6D28D9", fontWeight: "600" }}>⭐ Acesso Antecipado Premium</Text>
                <Text style={{ fontSize: 12, color: "#6D28D9", marginTop: 4 }}>
                  Usuários com plano Premium terão acesso às inscrições 1 hora antes da data de início definida acima.
                </Text>
              </View>

              {/* Prazo de Pagamento */}
              <Text style={styles.label}>Prazo de Pagamento (dias)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 3"
                keyboardType="number-pad"
                value={data.prazoPagamentoDias}
                onChangeText={(text) => updateData("prazoPagamentoDias", text)}
              />
              <Text style={{ fontSize: 12, color: "#6B7280", marginTop: 4 }}>
                Dias que o atleta tem para pagar após a inscrição ser confirmada.
              </Text>

              {/* Prazo para Lista de Espera */}
              <Text style={styles.label}>Prazo para Lista de Espera (dias)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 1"
                keyboardType="number-pad"
                value={data.prazoEsperaDias}
                onChangeText={(text) => updateData("prazoEsperaDias", text)}
              />
              <Text style={{ fontSize: 12, color: "#6B7280", marginTop: 4 }}>
                Dias que o próximo da lista de espera tem para pagar quando uma vaga abrir.
              </Text>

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
                  display="spinner"
                  onChange={(event, selectedDate) => {
                    if (selectedDate) {
                      if (showDatePicker === "dataInicio") updateData("dataInicio", selectedDate);
                      else if (showDatePicker === "dataFim") updateData("dataFim", selectedDate);
                      else if (showDatePicker === "inscricaoInicio") updateData("periodoInscricaoInicio", selectedDate);
                      else if (showDatePicker === "inscricaoFim") updateData("periodoInscricaoFim", selectedDate);
                    }
                    setShowDatePicker(null);
                  }}
                />
              )}
            </View>
          )}

          {/* STEP 2: Categorias e Configurações */}
          {currentStep === 2 && (
            <View style={styles.stepContainer}>
              <Text style={styles.stepTitle}>Categorias</Text>

              {/* Botões para adicionar categorias */}
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[styles.button, styles.buttonSecondary]}
                  onPress={() => setShowModalCategoriasSelecionadas(true)}
                >
                  <Ionicons name="add-circle-outline" size={20} color="#7D3CFF" />
                  <Text style={styles.buttonText}>Padrão</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, styles.buttonSecondary]}
                  onPress={() => setShowModalCategoriaCustomizada(true)}
                >
                  <Ionicons name="create-outline" size={20} color="#7D3CFF" />
                  <Text style={styles.buttonText}>Customizada</Text>
                </TouchableOpacity>
              </View>

              {/* Lista de categorias */}
              {data.categorias.map((cat, idx) => (
                <View key={idx} style={styles.categoriaItem}>
                  <Text style={styles.categoriaItemText}>{getNomeCategoria(cat)}</Text>
                  <TouchableOpacity onPress={() => removerCategoria(idx)}>
                    <Ionicons name="trash-outline" size={20} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}

              {/* Vagas por categoria */}
              <Text style={styles.label}>Vagas por Categoria *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 16"
                keyboardType="number-pad"
                value={data.vagasPorCategoria}
                onChangeText={(text) => updateData("vagasPorCategoria", text)}
              />

              {/* Visibilidade */}
              <Text style={styles.label}>Visibilidade</Text>
              <Text style={{ fontSize: 12, color: "#6B7280", marginBottom: 8 }}>
                <Text style={{ fontWeight: "700" }}>Público:</Text> Qualquer usuário pode acessar e se inscrever no torneio.{"\n"}
                <Text style={{ fontWeight: "700" }}>Privado:</Text> Só pode acessar após pedir solicitação e ter acesso liberado. Ideal para clubes e condomínios.
              </Text>
              <View style={styles.radioGroup}>
                {[
                  { label: "Público", value: "publico" },
                  { label: "Privado", value: "privado" },
                ].map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={styles.radioOption}
                    onPress={() => updateData("visibilidade", option.value as "publico" | "privado")}
                  >
                    <View
                      style={[
                        styles.radio,
                        data.visibilidade === option.value && styles.radioSelected,
                      ]}
                    >
                      {data.visibilidade === option.value && <View style={styles.radioDot} />}
                    </View>
                    <Text style={styles.radioLabel}>{option.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Tipo de Inscrição */}
              <Text style={styles.label}>Tipo de Inscrição</Text>
              <Text style={{ fontSize: 12, color: "#6B7280", marginBottom: 8 }}>
                <Text style={{ fontWeight: "700" }}>Livre:</Text> O usuário pode se inscrever em qualquer categoria.{"\n"}
                <Text style={{ fontWeight: "700" }}>Por ELO:</Text> O usuário só pode se inscrever na categoria correspondente à sua pontuação ELO ou em categorias acima. Categorias abaixo somente após permissão do organizador.
              </Text>
              <View style={styles.radioGroup}>
                {[
                  { label: "Livre", value: "livre" },
                  { label: "Por ELO", value: "por_elo" },
                ].map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={styles.radioOption}
                    onPress={() => updateData("tipoInscricao", option.value as "livre" | "por_elo")}
                  >
                    <View
                      style={[
                        styles.radio,
                        data.tipoInscricao === option.value && styles.radioSelected,
                      ]}
                    >
                      {data.tipoInscricao === option.value && <View style={styles.radioDot} />}
                    </View>
                    <Text style={styles.radioLabel}>{option.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Modais para categorias */}
              <ModalMultiSelect
                visible={showModalCategoriasSelecionadas}
                title="Selecione os Níveis"
                items={NIVEL_OPCOES.map((nivel, idx) => ({ label: nivel.label, index: idx }))}
                selectedIndexes={nivelSelecionados}
                onToggle={(idx) => {
                  setNivelSelecionados((prev) =>
                    prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                  );
                }}
                onClose={() => setShowModalCategoriasSelecionadas(false)}
              />

              <Modal visible={showModalCategoriaCustomizada} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                  <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                      <Text style={styles.modalTitle}>Categoria Customizada</Text>
                      <TouchableOpacity onPress={() => setShowModalCategoriaCustomizada(false)}>
                        <Ionicons name="close" size={24} color="#1F2937" />
                      </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.modalBody}>
                      <Text style={styles.label}>Nome da Categoria</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Ex: 60+"
                        value={novaCategoria}
                        onChangeText={setNovaCategoria}
                      />

                      <Text style={styles.label}>Tipo</Text>
                      <View style={styles.radioGroup}>
                        {TIPO_OPCOES.map((tipo) => (
                          <TouchableOpacity
                            key={tipo.value}
                            style={styles.radioOption}
                            onPress={() => setNovoTipoCategoria(tipo.value as "simples" | "duplas")}
                          >
                            <View
                              style={[
                                styles.radio,
                                novoTipoCategoria === tipo.value && styles.radioSelected,
                              ]}
                            >
                              {novoTipoCategoria === tipo.value && <View style={styles.radioDot} />}
                            </View>
                            <Text style={styles.radioLabel}>{tipo.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <Text style={styles.label}>Gênero</Text>
                      <View style={styles.radioGroup}>
                        {GENERO_OPCOES.map((genero) => (
                          <TouchableOpacity
                            key={genero.value}
                            style={styles.radioOption}
                            onPress={() => setNovoGeneroCategoria(genero.value as "masculino" | "feminino" | "misto")}
                          >
                            <View
                              style={[
                                styles.radio,
                                novoGeneroCategoria === genero.value && styles.radioSelected,
                              ]}
                            >
                              {novoGeneroCategoria === genero.value && <View style={styles.radioDot} />}
                            </View>
                            <Text style={styles.radioLabel}>{genero.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>

                    <View style={styles.modalButtons}>
                      <TouchableOpacity
                        style={[styles.button, styles.buttonSecondary]}
                        onPress={() => setShowModalCategoriaCustomizada(false)}
                      >
                        <Text style={styles.buttonText}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.button, styles.buttonPrimary]}
                        onPress={adicionarCategoriaCustomizada}
                      >
                        <Text style={styles.buttonTextPrimary}>Adicionar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </Modal>
            </View>
          )}

          {/* STEP 3: Formatos e Sistemas */}
          {currentStep === 3 && (
            <View style={styles.stepContainer}>
              <Text style={styles.stepTitle}>Formatos e Sistemas</Text>

              {/* Formatos de Sets */}
              <Text style={styles.label}>Formatos de Sets</Text>
              <View style={styles.buttonRow}>
                {FORMATO_SETS_OPCOES.map((formato) => (
                  <TouchableOpacity
                    key={formato.value}
                    style={[styles.button, styles.buttonSmall]}
                    onPress={() => adicionarFormatoSets(formato.value as "melhor_1" | "melhor_3" | "super_tiebreak")}
                  >
                    <Text style={styles.buttonText}>{formato.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {data.formatosSets.map((formato) => (
                <View key={formato.id} style={styles.formatoItem}>
                  <View style={styles.formatoHeader}>
                    <Text style={styles.formatoTitle}>{formato.nome}</Text>
                    <TouchableOpacity onPress={() => removerFormatoSets(formato.id)}>
                      <Ionicons name="trash-outline" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() => {
                      setFormatoEmEdicao(formato);
                      setShowModalFormatoCategoria(true);
                    }}
                  >
                    <Text style={styles.editButtonText}>Selecionar Categorias</Text>
                  </TouchableOpacity>
                </View>
              ))}

              {/* Sistemas de Disputa */}
              <Text style={styles.label}>Sistemas de Disputa</Text>
              <View style={styles.buttonRow}>
                {SISTEMA_DISPUTA_OPCOES.map((sistema) => (
                  <TouchableOpacity
                    key={sistema.value}
                    style={[styles.button, styles.buttonSmall]}
                    onPress={() => adicionarSistemaDisputa(sistema.value as "eliminatoria_simples" | "eliminatoria_dupla" | "round_robin" | "grupos_mata_mata")}
                  >
                    <Text style={styles.buttonText}>{sistema.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {data.sistemaDisputa.map((sistema) => (
                <View key={sistema.id} style={styles.formatoItem}>
                  <View style={styles.formatoHeader}>
                    <Text style={styles.formatoTitle}>{sistema.nome}</Text>
                    <TouchableOpacity onPress={() => removerSistemaDisputa(sistema.id)}>
                      <Ionicons name="trash-outline" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    style={styles.editButton}
                    onPress={() => {
                      setSistemaEmEdicao(sistema);
                      setShowModalSistemaCategoria(true);
                    }}
                  >
                    <Text style={styles.editButtonText}>Selecionar Categorias</Text>
                  </TouchableOpacity>
                </View>
              ))}

              {/* Tiebreak no 3º Set */}
              <View style={styles.checkboxContainer}>
                <TouchableOpacity
                  style={[styles.checkbox, data.tiebreakTerceiro && styles.checkboxActive]}
                  onPress={() => updateData("tiebreakTerceiro", !data.tiebreakTerceiro)}
                >
                  {data.tiebreakTerceiro && <Ionicons name="checkmark" size={16} color="#FFF" />}
                </TouchableOpacity>
                <Text style={styles.checkboxLabel}>Tiebreak no 3º Set</Text>
              </View>

              {/* Modais para seleção de categorias */}
              <ModalMultiSelect
                visible={showModalFormatoCategoria}
                title="Selecione as Categorias"
                items={data.categorias.map((cat, idx) => ({ label: getNomeCategoria(cat), index: idx }))}
                selectedIndexes={formatoEmEdicao?.categoriasSelecionadas || []}
                onToggle={toggleCategoriaEmFormato}
                onClose={() => setShowModalFormatoCategoria(false)}
              />

              <ModalMultiSelect
                visible={showModalSistemaCategoria}
                title="Selecione as Categorias"
                items={data.categorias.map((cat, idx) => ({ label: getNomeCategoria(cat), index: idx }))}
                selectedIndexes={sistemaEmEdicao?.categoriasSelecionadas || []}
                onToggle={toggleCategoriaEmSistema}
                onClose={() => setShowModalSistemaCategoria(false)}
              />
            </View>
          )}

          {/* STEP 4: Taxas e Camiseta */}
          {currentStep === 4 && (
            <View style={styles.stepContainer}>
              <Text style={styles.stepTitle}>Taxas e Camiseta</Text>

              {/* Taxas de Inscrição */}
              <Text style={styles.label}>Taxa Inscrição Simples (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 50"
                keyboardType="decimal-pad"
                value={data.taxaInscricaoSimples}
                onChangeText={(text) => updateData("taxaInscricaoSimples", text)}
              />

              <Text style={styles.label}>Taxa Inscrição Duplas (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 100"
                keyboardType="decimal-pad"
                value={data.taxaInscricaoDuplas}
                onChangeText={(text) => updateData("taxaInscricaoDuplas", text)}
              />

              <Text style={styles.label}>Taxa Inscrição Ambos (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 120"
                keyboardType="decimal-pad"
                value={data.taxaInscricaoAmbos}
                onChangeText={(text) => updateData("taxaInscricaoAmbos", text)}
              />

              {/* Camiseta */}
              <Text style={{ fontSize: 12, color: "#6B7280", marginTop: 16, marginBottom: 8 }}>
                Se o torneio incluir camiseta, marque a opção abaixo. Caso seja tamanho único, não é necessário selecionar nenhum tamanho.
              </Text>
              <View style={styles.checkboxContainer}>
              <TouchableOpacity
                style={[styles.checkbox, data.temCamiseta && styles.checkboxActive]}
                onPress={() => updateData("temCamiseta", !data.temCamiseta)}
              >
                {data.temCamiseta && <Ionicons name="checkmark" size={16} color="#FFF" />}
              </TouchableOpacity>
                <Text style={styles.checkboxLabel}>Torneio com Camiseta</Text>
              </View>

              {data.temCamiseta && (
                <>
                  <Text style={styles.label}>Tamanhos Disponíveis</Text>
                  <Text style={{ fontSize: 12, color: "#6B7280", marginBottom: 8 }}>
                    Selecione os tamanhos disponíveis. Se for tamanho único, deixe todos desmarcados.
                  </Text>
                  <View style={styles.tamanhoContainer}>
                    {TAMANHOS_CAMISETA.map((tamanho) => (
                      <TouchableOpacity
                        key={tamanho}
                        style={[
                          styles.tamanhoButton,
                          data.tamanhosCamiseta.includes(tamanho) && styles.tamanhoButtonSelected,
                        ]}
                        onPress={() => toggleTamanhoCamiseta(tamanho)}
                      >
                        <Text
                          style={[
                            styles.tamanhoButtonText,
                            data.tamanhosCamiseta.includes(tamanho) && styles.tamanhoButtonTextSelected,
                          ]}
                        >
                          {tamanho}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
            </View>
          )}

          {/* Botões de Navegação */}
          <View style={styles.navigationContainer}>
            {currentStep > 1 && (
              <TouchableOpacity
                style={[styles.button, styles.buttonSecondary]}
                onPress={() => setCurrentStep((prev) => (prev - 1) as Step)}
              >
                <Ionicons name="chevron-back" size={20} color="#7D3CFF" />
                <Text style={styles.buttonText}>Anterior</Text>
              </TouchableOpacity>
            )}

            {currentStep < 4 ? (
              <TouchableOpacity
                style={[styles.button, styles.buttonPrimary, { flex: currentStep === 1 ? 1 : 0 }]}
                onPress={() => setCurrentStep((prev) => (prev + 1) as Step)}
              >
                <Text style={styles.buttonTextPrimary}>Próximo</Text>
                <Ionicons name="chevron-forward" size={20} color="#FFF" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.button, styles.buttonPrimary]}
                onPress={handleSalvar}
                disabled={saving || uploadingPhoto}
              >
                {saving || uploadingPhoto ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                    <Text style={styles.buttonTextPrimary}>Salvar Alterações</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>

          {/* Indicador de Passo */}
          <View style={styles.stepIndicator}>
            {[1, 2, 3, 4].map((step) => (
              <View
                key={step}
                style={[
                  styles.stepDot,
                  currentStep >= step && styles.stepDotActive,
                ]}
              />
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#666",
  },
  stepContainer: {
    marginBottom: 20,
  },
  stepTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#1F2937",
    backgroundColor: "#FAFAFA",
  },
  textArea: {
    textAlignVertical: "top",
    minHeight: 80,
  },
  dropdownButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#FAFAFA",
  },
  dropdownButtonText: {
    fontSize: 14,
    color: "#1F2937",
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#FAFAFA",
  },
  dateButtonText: {
    fontSize: 14,
    color: "#1F2937",
  },
  fotoContainer: {
    width: "100%",
    height: 180,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 16,
    backgroundColor: "#F3F4F6",
  },
  fotoPreview: {
    width: "100%",
    height: "100%",
  },
  fotoPlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  fotoText: {
    marginTop: 8,
    fontSize: 12,
    color: "#7D3CFF",
  },
  radioGroup: {
    flexDirection: "row",
    gap: 16,
    marginTop: 8,
  },
  radioOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#D1D5DB",
    justifyContent: "center",
    alignItems: "center",
  },
  radioSelected: {
    borderColor: "#7D3CFF",
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#7D3CFF",
  },
  radioLabel: {
    fontSize: 14,
    color: "#1F2937",
  },
  checkboxContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: "#D1D5DB",
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxActive: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  checkboxLabel: {
    fontSize: 14,
    color: "#1F2937",
  },
  categoriaItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    marginBottom: 8,
  },
  categoriaItemText: {
    fontSize: 14,
    color: "#1F2937",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  buttonSmall: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    flex: 1,
    minWidth: "48%",
  },
  buttonPrimary: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
    flex: 1,
  },
  buttonSecondary: {
    backgroundColor: "#FFF",
    borderColor: "#E5E7EB",
    flex: 1,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  buttonTextPrimary: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  formatoItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    marginBottom: 8,
  },
  formatoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  formatoTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  editButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#7D3CFF",
    borderRadius: 6,
    alignItems: "center",
  },
  editButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  tamanhoContainer: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  tamanhoButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 6,
    backgroundColor: "#FFF",
  },
  tamanhoButtonSelected: {
    backgroundColor: "#7D3CFF",
    borderColor: "#7D3CFF",
  },
  tamanhoButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1F2937",
  },
  tamanhoButtonTextSelected: {
    color: "#FFF",
  },
  navigationContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  stepIndicator: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
    marginBottom: 20,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E5E7EB",
  },
  stepDotActive: {
    backgroundColor: "#7D3CFF",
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
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  modalOption: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalOptionText: {
    fontSize: 14,
    color: "#1F2937",
  },
  modalCheckboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalCheckboxText: {
    fontSize: 14,
    color: "#1F2937",
  },
  modalCloseButton: {
    marginHorizontal: 16,
    marginVertical: 12,
    paddingVertical: 10,
    backgroundColor: "#7D3CFF",
    borderRadius: 8,
    alignItems: "center",
  },
  modalCloseButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
