// app/empresa/academia/editar-torneio/[id].tsx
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
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import AppHeader from "../../../../components/AppHeader";
import { supabase } from "../../../../lib/supabase";
import { uploadImage } from "../../../../lib/uploadImage";

type Torneio = {
  id: string;
  nome: string;
  data_inicio: string;
  data_fim: string;
  local: string;
  descricao: string;
  categorias_aceitas: string[];
  max_inscritos_por_categoria: number;
  status: string;
  inscricoes_abertas: boolean;
  config: {
    foto?: string;
    formato_jogo?: string;
    sistema_disputa?: string;
    formato_sets?: string;
    tiebreak_terceiro?: boolean;
    periodo_inscricao_inicio?: string;
    periodo_inscricao_fim?: string;
    maximo_inscritos?: number;
    aprovacao_automatica?: boolean;
    taxa_inscricao_simples?: number;
    taxa_inscricao_duplas?: number;
    taxa_inscricao_ambos?: number;
  };
};

const CATEGORIAS_OPCOES = [
  { label: "Avançado", value: "avancado" },
  { label: "Intermediário A", value: "intermediario_a" },
  { label: "Intermediário B", value: "intermediario_b" },
  { label: "Intermediário C", value: "intermediario_c" },
  { label: "Básico", value: "basico" },
  { label: "Iniciante", value: "iniciante" },
];

export default function EditarTorneioScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [torneio, setTorneio] = useState<Torneio | null>(null);

  // Estados para os campos editáveis
  const [nome, setNome] = useState("");
  const [local, setLocal] = useState("");
  const [descricao, setDescricao] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [categorias, setCategorias] = useState<string[]>([]);
  const [vagasPorCategoria, setVagasPorCategoria] = useState("");
  const [maximoInscritos, setMaximoInscritos] = useState("");
  const [taxaSimples, setTaxaSimples] = useState("");
  const [taxaDuplas, setTaxaDuplas] = useState("");
  const [taxaAmbos, setTaxaAmbos] = useState("");

  // Estados para DatePicker
  const [dataInicio, setDataInicio] = useState(new Date());
  const [dataFim, setDataFim] = useState(new Date());
  const [periodoInscricaoInicio, setPeriodoInscricaoInicio] = useState(new Date());
  const [periodoInscricaoFim, setPeriodoInscricaoFim] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState<{
    field: "inicio" | "fim" | "inscricao_inicio" | "inscricao_fim" | null;
  }>({ field: null });

  useEffect(() => {
    carregarTorneio();
  }, [id]);

  async function carregarTorneio() {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from("torneios")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        Alert.alert("Erro", "Não foi possível carregar o torneio");
        router.back();
        return;
      }

      setTorneio(data);
      setNome(data.nome || "");
      setLocal(data.local || "");
      setDescricao(data.descricao || "");
      setFoto(data.config?.foto || null);
      setCategorias(data.categorias_aceitas || []);
      setVagasPorCategoria(String(data.max_inscritos_por_categoria || ""));
      setMaximoInscritos(String(data.config?.maximo_inscritos || ""));
      setTaxaSimples(String(data.config?.taxa_inscricao_simples || ""));
      setTaxaDuplas(String(data.config?.taxa_inscricao_duplas || ""));
      setTaxaAmbos(String(data.config?.taxa_inscricao_ambos || ""));

      // Converter datas
      if (data.data_inicio) setDataInicio(new Date(data.data_inicio));
      if (data.data_fim) setDataFim(new Date(data.data_fim));
      if (data.config?.periodo_inscricao_inicio)
        setPeriodoInscricaoInicio(new Date(data.config.periodo_inscricao_inicio));
      if (data.config?.periodo_inscricao_fim)
        setPeriodoInscricaoFim(new Date(data.config.periodo_inscricao_fim));
    } catch (error) {
    } finally {
      setLoading(false);
    }
  }

  async function handleEscolherFoto() {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permissão necessária",
          "Precisamos de permissão para acessar suas fotos"
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setUploadingPhoto(true);
        const imageUri = result.assets[0].uri;

        // Upload para Supabase Storage
        const publicUrl = await uploadImage(imageUri, "fotos", "torneios");

        if (publicUrl) {
          setFoto(publicUrl);
          Alert.alert("Sucesso!", "Foto atualizada. Não esqueça de salvar as alterações.");
        }
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível fazer upload da foto");
    } finally {
      setUploadingPhoto(false);
    }
  }

  function toggleCategoria(categoria: string) {
    setCategorias((prev) =>
      prev.includes(categoria)
        ? prev.filter((c) => c !== categoria)
        : [...prev, categoria]
    );
  }

  function formatarDataBR(date: Date): string {
    const dia = String(date.getDate()).padStart(2, "0");
    const mes = String(date.getMonth() + 1).padStart(2, "0");
    const ano = date.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  async function handleSalvar() {
    if (!nome.trim()) {
      Alert.alert("Atenção", "O nome do torneio é obrigatório");
      return;
    }

    if (!local.trim()) {
      Alert.alert("Atenção", "O local do torneio é obrigatório");
      return;
    }

    if (categorias.length === 0) {
      Alert.alert("Atenção", "Selecione pelo menos uma categoria");
      return;
    }

    try {
      setSaving(true);

      const updateData: any = {
        nome: nome.trim(),
        local: local.trim(),
        descricao: descricao.trim(),
        categorias_aceitas: categorias,
        max_inscritos_por_categoria: parseInt(vagasPorCategoria) || 0,
        data_inicio: dataInicio.toISOString().split("T")[0],
        data_fim: dataFim.toISOString().split("T")[0],
        config: {
          foto,
          maximo_inscritos: parseInt(maximoInscritos) || 0,
          periodo_inscricao_inicio: periodoInscricaoInicio.toISOString().split("T")[0],
          periodo_inscricao_fim: periodoInscricaoFim.toISOString().split("T")[0],
          taxa_inscricao_simples: taxaSimples ? parseFloat(taxaSimples) : 0,
          taxa_inscricao_duplas: taxaDuplas ? parseFloat(taxaDuplas) : 0,
          taxa_inscricao_ambos: taxaAmbos ? parseFloat(taxaAmbos) : 0,
        },
      };

      const { error } = await supabase
        .from("torneios")
        .update(updateData)
        .eq("id", id);

      if (error) {
        Alert.alert("Erro", "Não foi possível salvar as alterações");
        return;
      }

      Alert.alert("Sucesso!", "Torneio atualizado com sucesso", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error) {
      Alert.alert("Erro", "Ocorreu um erro ao salvar");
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
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Editar Torneio" showBack />

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Foto do Torneio */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Foto do Torneio</Text>
            <TouchableOpacity
              style={styles.photoContainer}
              onPress={handleEscolherFoto}
              disabled={uploadingPhoto}
            >
              {uploadingPhoto ? (
                <ActivityIndicator size="large" color="#7D3CFF" />
              ) : foto ? (
                <Image source={{ uri: foto }} style={styles.photo} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Ionicons name="camera-outline" size={40} color="#CCC" />
                  <Text style={styles.photoPlaceholderText}>
                    Toque para adicionar foto
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Informações Básicas */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Informações Básicas</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nome do Torneio *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Torneio de Verão 2025"
                value={nome}
                onChangeText={setNome}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Local *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Clube de Tênis XYZ"
                value={local}
                onChangeText={setLocal}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Descrição</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Descreva o torneio..."
                value={descricao}
                onChangeText={setDescricao}
                multiline
                numberOfLines={4}
              />
            </View>
          </View>

          {/* Datas */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Datas do Torneio</Text>

            <View style={styles.dateRow}>
              <View style={styles.dateGroup}>
                <Text style={styles.label}>Data Início</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker({ field: "inicio" })}
                >
                  <Ionicons name="calendar-outline" size={20} color="#666" />
                  <Text style={styles.dateButtonText}>
                    {formatarDataBR(dataInicio)}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.dateGroup}>
                <Text style={styles.label}>Data Fim</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker({ field: "fim" })}
                >
                  <Ionicons name="calendar-outline" size={20} color="#666" />
                  <Text style={styles.dateButtonText}>
                    {formatarDataBR(dataFim)}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Período de Inscrições */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Período de Inscrições</Text>

            <View style={styles.dateRow}>
              <View style={styles.dateGroup}>
                <Text style={styles.label}>Início</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker({ field: "inscricao_inicio" })}
                >
                  <Ionicons name="calendar-outline" size={20} color="#666" />
                  <Text style={styles.dateButtonText}>
                    {formatarDataBR(periodoInscricaoInicio)}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.dateGroup}>
                <Text style={styles.label}>Fim</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => setShowDatePicker({ field: "inscricao_fim" })}
                >
                  <Ionicons name="calendar-outline" size={20} color="#666" />
                  <Text style={styles.dateButtonText}>
                    {formatarDataBR(periodoInscricaoFim)}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Categorias */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Categorias *</Text>
            <View style={styles.categoriasList}>
              {CATEGORIAS_OPCOES.map((cat) => (
                <TouchableOpacity
                  key={cat.value}
                  style={[
                    styles.categoriaChip,
                    categorias.includes(cat.value) && styles.categoriaChipActive,
                  ]}
                  onPress={() => toggleCategoria(cat.value)}
                >
                  <Text
                    style={[
                      styles.categoriaChipText,
                      categorias.includes(cat.value) &&
                        styles.categoriaChipTextActive,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Vagas e Taxas */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vagas e Taxas</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Vagas por Categoria</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 16"
                value={vagasPorCategoria}
                onChangeText={setVagasPorCategoria}
                keyboardType="number-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Máximo de Inscritos</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 64"
                value={maximoInscritos}
                onChangeText={setMaximoInscritos}
                keyboardType="number-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Taxa Inscrição Simples (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                value={taxaSimples}
                onChangeText={setTaxaSimples}
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Taxa Inscrição Duplas (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                value={taxaDuplas}
                onChangeText={setTaxaDuplas}
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Taxa Inscrição Ambos (R$)</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                value={taxaAmbos}
                onChangeText={setTaxaAmbos}
                keyboardType="decimal-pad"
              />
            </View>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* Botão Salvar */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSalvar}
            disabled={saving}
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFF" />
            <Text style={styles.saveButtonText}>
              {saving ? "Salvando..." : "Salvar Alterações"}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* DatePicker */}
      {showDatePicker.field && (
        <DateTimePicker
          value={
            showDatePicker.field === "inicio"
              ? dataInicio
              : showDatePicker.field === "fim"
              ? dataFim
              : showDatePicker.field === "inscricao_inicio"
              ? periodoInscricaoInicio
              : periodoInscricaoFim
          }
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShowDatePicker({ field: null });
            if (selectedDate) {
              if (showDatePicker.field === "inicio") setDataInicio(selectedDate);
              else if (showDatePicker.field === "fim") setDataFim(selectedDate);
              else if (showDatePicker.field === "inscricao_inicio")
                setPeriodoInscricaoInicio(selectedDate);
              else if (showDatePicker.field === "inscricao_fim")
                setPeriodoInscricaoFim(selectedDate);
            }
          }}
        />
      )}    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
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
  dateRow: {
    flexDirection: "row",
    gap: 12,
  },
  dateGroup: {
    flex: 1,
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
  categoriasList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoriaChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  categoriaChipActive: {
    backgroundColor: "#F5F0FF",
    borderColor: "#7D3CFF",
  },
  categoriaChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  categoriaChipTextActive: {
    color: "#7D3CFF",
  },
  footer: {
    padding: 16,
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
});
