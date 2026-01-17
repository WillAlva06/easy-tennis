import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Picker } from "@react-native-picker/picker";
import { router } from "expo-router";
import { useEffect, useState } from "react";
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
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";

// Lista de estados brasileiros
const ESTADOS = [
  { sigla: "", nome: "Selecione o estado" },
  { sigla: "AC", nome: "Acre" },
  { sigla: "AL", nome: "Alagoas" },
  { sigla: "AP", nome: "Amapá" },
  { sigla: "AM", nome: "Amazonas" },
  { sigla: "BA", nome: "Bahia" },
  { sigla: "CE", nome: "Ceará" },
  { sigla: "DF", nome: "Distrito Federal" },
  { sigla: "ES", nome: "Espírito Santo" },
  { sigla: "GO", nome: "Goiás" },
  { sigla: "MA", nome: "Maranhão" },
  { sigla: "MT", nome: "Mato Grosso" },
  { sigla: "MS", nome: "Mato Grosso do Sul" },
  { sigla: "MG", nome: "Minas Gerais" },
  { sigla: "PA", nome: "Pará" },
  { sigla: "PB", nome: "Paraíba" },
  { sigla: "PR", nome: "Paraná" },
  { sigla: "PE", nome: "Pernambuco" },
  { sigla: "PI", nome: "Piauí" },
  { sigla: "RJ", nome: "Rio de Janeiro" },
  { sigla: "RN", nome: "Rio Grande do Norte" },
  { sigla: "RS", nome: "Rio Grande do Sul" },
  { sigla: "RO", nome: "Rondônia" },
  { sigla: "RR", nome: "Roraima" },
  { sigla: "SC", nome: "Santa Catarina" },
  { sigla: "SP", nome: "São Paulo" },
  { sigla: "SE", nome: "Sergipe" },
  { sigla: "TO", nome: "Tocantins" },
];

// Principais cidades por estado (simplificado)
const CIDADES_POR_ESTADO: { [key: string]: string[] } = {
  SP: ["São Paulo", "Campinas", "Santos", "Ribeirão Preto", "Sorocaba", "São José dos Campos", "Outra"],
  RJ: ["Rio de Janeiro", "Niterói", "Campos dos Goytacazes", "Petrópolis", "Nova Iguaçu", "Outra"],
  MG: ["Belo Horizonte", "Uberlândia", "Contagem", "Juiz de Fora", "Betim", "Outra"],
  RS: ["Porto Alegre", "Caxias do Sul", "Pelotas", "Canoas", "Santa Maria", "Outra"],
  PR: ["Curitiba", "Londrina", "Maringá", "Ponta Grossa", "Cascavel", "Outra"],
  SC: ["Florianópolis", "Joinville", "Blumenau", "Chapecó", "Itajaí", "Outra"],
  BA: ["Salvador", "Feira de Santana", "Vitória da Conquista", "Camaçari", "Ilhéus", "Outra"],
  PE: ["Recife", "Jaboatão dos Guararapes", "Olinda", "Caruaru", "Petrolina", "Outra"],
  CE: ["Fortaleza", "Caucaia", "Juazeiro do Norte", "Maracanaú", "Sobral", "Outra"],
  // Adicione mais conforme necessário
};

export default function EditarPerfilEmpresaScreen() {
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  
  // Dados do perfil
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [telefone, setTelefone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cidade, setCidade] = useState("");
  const [cidadeOutra, setCidadeOutra] = useState(""); // Para quando selecionar "Outra"
  const [estado, setEstado] = useState("");
  const [endereco, setEndereco] = useState("");
  const [especialidade, setEspecialidade] = useState("");
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  
  // Novos campos
  const [quadrasSaibro, setQuadrasSaibro] = useState("");
  const [quadrasRapida, setQuadrasRapida] = useState("");
  const [quadrasGrama, setQuadrasGrama] = useState("");
  const [quadrasCobertas, setQuadrasCobertas] = useState("");
  const [siteUrl, setSiteUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");

  // Lista de cidades disponíveis baseada no estado selecionado
  const [cidadesDisponiveis, setCidadesDisponiveis] = useState<string[]>([]);

  useEffect(() => {
    carregarDados();
  }, []);

  // Atualizar cidades quando estado mudar
  useEffect(() => {
    if (estado) {
      setCidadesDisponiveis(CIDADES_POR_ESTADO[estado] || ["Outra"]);
      // Se a cidade atual não está na lista, resetar
      if (cidade && !CIDADES_POR_ESTADO[estado]?.includes(cidade)) {
        setCidade("");
      }
    } else {
      setCidadesDisponiveis([]);
    }
  }, [estado]);

  async function carregarDados() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        router.back();
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) {
        Alert.alert("Erro", "Não foi possível carregar os dados");
        return;
      }

      if (profile) {
        setNome(profile.name || "");
        setDescricao(profile.descricao || "");
        setTelefone(profile.telefone || "");
        setWhatsapp(profile.whatsapp || "");
        setEstado(profile.state || "");
        setCidade(profile.city || "");
        setEndereco(profile.endereco || "");
        setEspecialidade(profile.especialidade || "");
        setFotoUrl(profile.foto_url || null);
        
        // Novos campos
        setQuadrasSaibro(profile.quadras_saibro ? String(profile.quadras_saibro) : "");
        setQuadrasRapida(profile.quadras_rapida ? String(profile.quadras_rapida) : "");
        setQuadrasGrama(profile.quadras_grama ? String(profile.quadras_grama) : "");
        setQuadrasCobertas(profile.quadras_cobertas ? String(profile.quadras_cobertas) : "");
        setSiteUrl(profile.site_url || "");
        setInstagramUrl(profile.instagram_url || "");
      }
    } catch (error: any) {
      Alert.alert("Erro", error.message);
    } finally {
      setLoadingData(false);
    }
  }

  async function selecionarFoto() {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== "granted") {
        Alert.alert("Permissão necessária", "Precisamos de permissão para acessar suas fotos");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const localUri = result.assets[0].uri;
        
        // Fazer upload para Supabase Storage
        const uploadedUrl = await uploadFotoParaSupabase(localUri);
        
        if (uploadedUrl) {
          setFotoUrl(uploadedUrl);
        }
      }
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível selecionar a foto");
    }
  }

  async function uploadFotoParaSupabase(localUri: string): Promise<string | null> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert("Erro", "Usuário não autenticado");
        return null;
      }

      // Criar nome único para o arquivo
      const fileExt = localUri.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      // Ler arquivo como ArrayBuffer (funciona no React Native)
      const response = await fetch(localUri);
      const arrayBuffer = await response.arrayBuffer();

      // Upload para Supabase Storage
      const { data, error } = await supabase.storage
        .from('avatars')
        .upload(filePath, arrayBuffer, {
          contentType: `image/${fileExt}`,
          upsert: true,
        });

      if (error) {
        Alert.alert("Erro", `Não foi possível fazer upload: ${error.message}`);
        return null;
      }

      // Obter URL pública
      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      return urlData.publicUrl;
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível processar a foto");
      return null;
    }
  }

  async function handleSalvar() {
    // Validações
    if (!nome.trim()) {
      Alert.alert("Erro", "Digite o nome da empresa");
      return;
    }

    if (!estado) {
      Alert.alert("Erro", "Selecione o estado");
      return;
    }

    if (!cidade) {
      Alert.alert("Erro", "Selecione a cidade");
      return;
    }

    // Se selecionou "Outra", precisa digitar o nome
    if (cidade === "Outra" && !cidadeOutra.trim()) {
      Alert.alert("Erro", "Digite o nome da cidade");
      return;
    }

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        setLoading(false);
        return;
      }

      // Usar cidade digitada se selecionou "Outra"
      const cidadeFinal = cidade === "Outra" ? cidadeOutra.trim() : cidade;

      // Preparar dados para atualizar
      const updates: any = {
        name: nome.trim(),
        descricao: descricao.trim() || null,
        telefone: telefone.trim() || null,
        whatsapp: whatsapp.trim() || null,
        city: cidadeFinal,
        state: estado,
        endereco: endereco.trim() || null,
        especialidade: especialidade.trim() || null,
        foto_url: fotoUrl,
        quadras_saibro: quadrasSaibro ? Number(quadrasSaibro) : null,
        quadras_rapida: quadrasRapida ? Number(quadrasRapida) : null,
        quadras_grama: quadrasGrama ? Number(quadrasGrama) : null,
        quadras_cobertas: quadrasCobertas ? Number(quadrasCobertas) : null,
        site_url: siteUrl.trim() || null,
        instagram_url: instagramUrl.trim() || null,
      };

      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", user.id);

      if (error) {
        Alert.alert("Erro", "Não foi possível atualizar o perfil");
        setLoading(false);
        return;
      }

      Alert.alert(
        "Sucesso! 🎉",
        "Perfil atualizado com sucesso!",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert("Erro", error.message || "Erro ao salvar perfil");
    } finally {
      setLoading(false);
    }
  }

  if (loadingData) {
    return (
      <View style={styles.container}>
        <AppHeader title="Editar Perfil" showBack />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <AppHeader title="Editar Perfil" subtitle="Atualize suas informações" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Foto */}
        <View style={styles.fotoSection}>
          <TouchableOpacity style={styles.fotoContainer} onPress={selecionarFoto}>
            {fotoUrl ? (
              <Image source={{ uri: fotoUrl }} style={styles.foto} />
            ) : (
              <View style={styles.fotoPlaceholder}>
                <Ionicons name="camera-outline" size={40} color="#999" />
              </View>
            )}
            <View style={styles.fotoEditIcon}>
              <Ionicons name="pencil" size={16} color="#FFF" />
            </View>
          </TouchableOpacity>
          <Text style={styles.fotoHint}>Toque para alterar a foto</Text>
        </View>

        {/* Formulário */}
        <View style={styles.form}>
          <Text style={styles.label}>Nome da Empresa *</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Academia TechSet"
            value={nome}
            onChangeText={setNome}
            maxLength={100}
          />

          <Text style={styles.label}>Descrição</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            placeholder="Descreva sua empresa..."
            value={descricao}
            onChangeText={setDescricao}
            multiline
            numberOfLines={4}
            maxLength={300}
          />
          <Text style={styles.charCount}>{descricao.length}/300</Text>

          <Text style={styles.label}>Telefone</Text>
          <TextInput
            style={styles.input}
            placeholder="(11) 1234-5678"
            value={telefone}
            onChangeText={setTelefone}
            keyboardType="phone-pad"
            maxLength={15}
          />

          <Text style={styles.label}>WhatsApp</Text>
          <TextInput
            style={styles.input}
            placeholder="11999999999"
            value={whatsapp}
            onChangeText={setWhatsapp}
            keyboardType="phone-pad"
            maxLength={15}
          />

          {/* DROPDOWN DE ESTADO */}
          <Text style={styles.label}>Estado (UF) *</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={estado}
              onValueChange={(value) => setEstado(value)}
              style={styles.picker}
            >
              {ESTADOS.map((est) => (
                <Picker.Item key={est.sigla} label={est.nome} value={est.sigla} />
              ))}
            </Picker>
          </View>

          {/* DROPDOWN DE CIDADE */}
          {estado && cidadesDisponiveis.length > 0 && (
            <>
              <Text style={styles.label}>Cidade *</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={cidade}
                  onValueChange={(value) => setCidade(value)}
                  style={styles.picker}
                >
                  <Picker.Item label="Selecione a cidade" value="" />
                  {cidadesDisponiveis.map((cid) => (
                    <Picker.Item key={cid} label={cid} value={cid} />
                  ))}
                </Picker>
              </View>
            </>
          )}

          {/* Campo para digitar cidade se selecionou "Outra" */}
          {cidade === "Outra" && (
            <>
              <Text style={styles.label}>Nome da Cidade *</Text>
              <TextInput
                style={styles.input}
                placeholder="Digite o nome da cidade"
                value={cidadeOutra}
                onChangeText={setCidadeOutra}
                maxLength={100}
              />
            </>
          )}

          <Text style={styles.label}>Endereço Completo</Text>
          <TextInput
            style={styles.input}
            placeholder="Rua, número, bairro"
            value={endereco}
            onChangeText={setEndereco}
            maxLength={200}
          />

          <Text style={styles.label}>Especialidade</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Tênis de alta performance"
            value={especialidade}
            onChangeText={setEspecialidade}
            maxLength={100}
          />

          {/* NOVOS CAMPOS - QUANTIDADE DE QUADRAS */}
          <Text style={styles.sectionTitle}>📊 Quantidade de Quadras</Text>
          
          <Text style={styles.label}>Quadras de Saibro</Text>
          <TextInput
            style={styles.input}
            placeholder="0"
            value={quadrasSaibro}
            onChangeText={setQuadrasSaibro}
            keyboardType="number-pad"
            maxLength={2}
          />

          <Text style={styles.label}>Quadras Rápidas</Text>
          <TextInput
            style={styles.input}
            placeholder="0"
            value={quadrasRapida}
            onChangeText={setQuadrasRapida}
            keyboardType="number-pad"
            maxLength={2}
          />

          <Text style={styles.label}>Quadras de Grama</Text>
          <TextInput
            style={styles.input}
            placeholder="0"
            value={quadrasGrama}
            onChangeText={setQuadrasGrama}
            keyboardType="number-pad"
            maxLength={2}
          />

          <Text style={styles.label}>Quadras Cobertas</Text>
          <TextInput
            style={styles.input}
            placeholder="0"
            value={quadrasCobertas}
            onChangeText={setQuadrasCobertas}
            keyboardType="number-pad"
            maxLength={2}
          />

          {/* NOVOS CAMPOS - REDES SOCIAIS */}
          <Text style={styles.sectionTitle}>🌐 Redes Sociais e Site</Text>

          <Text style={styles.label}>Site</Text>
          <TextInput
            style={styles.input}
            placeholder="https://www.seusite.com.br"
            value={siteUrl}
            onChangeText={setSiteUrl}
            keyboardType="url"
            autoCapitalize="none"
            maxLength={200}
          />

          <Text style={styles.label}>Instagram</Text>
          <TextInput
            style={styles.input}
            placeholder="@suaacademia"
            value={instagramUrl}
            onChangeText={setInstagramUrl}
            autoCapitalize="none"
            maxLength={100}
          />
        </View>

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleSalvar}
          disabled={loading}
        >
          <Ionicons name="checkmark-circle" size={20} color="#FFF" />
          <Text style={styles.buttonText}>
            {loading ? "Salvando..." : "Salvar Alterações"}
          </Text>
        </TouchableOpacity>      </ScrollView>
    </KeyboardAvoidingView>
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
  loadingText: {
    fontSize: 16,
    color: "#666",
  },
  scrollContent: {
    padding: 16,
  },
  fotoSection: {
    alignItems: "center",
    marginBottom: 24,
  },
  fotoContainer: {
    position: "relative",
  },
  foto: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  fotoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
  },
  fotoEditIcon: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#6D4AFF",
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#F5F6FA",
  },
  fotoHint: {
    fontSize: 13,
    color: "#999",
    marginTop: 8,
  },
  form: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1A1A1A",
    marginTop: 16,
    marginBottom: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1A1A1A",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#FFF",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 16,
  },
  inputMultiline: {
    height: 100,
    textAlignVertical: "top",
    marginBottom: 4,
  },
  charCount: {
    fontSize: 12,
    color: "#999",
    textAlign: "right",
    marginBottom: 16,
  },
  pickerContainer: {
    backgroundColor: "#FFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 16,
    overflow: "hidden",
  },
  picker: {
    height: 50,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#6D4AFF",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
});
