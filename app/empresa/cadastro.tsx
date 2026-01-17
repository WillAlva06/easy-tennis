// app/empresa/cadastro.tsx - MODERNO
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { uploadImage } from "../../lib/uploadImage";
import { useRouter } from "expo-router";
import { useState } from "react";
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
  Modal,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { supabase } from "../../lib/supabase";

const ESTADOS_CIDADES: Record<string, string[]> = {
  "RJ": ["Rio de Janeiro", "Niterói", "São Gonçalo", "Duque de Caxias", "Nova Iguaçu", "Belford Roxo", "Campos dos Goytacazes", "Petrópolis", "Volta Redonda", "Magé", "Itaboraí", "Macaé", "Cabo Frio", "Nova Friburgo", "Barra Mansa", "Angra dos Reis", "Teresópolis", "Mesquita", "Nilópolis", "Maricá"],
  "SP": ["São Paulo", "Guarulhos", "Campinas", "São Bernardo do Campo", "Santo André", "Osasco", "São José dos Campos", "Ribeirão Preto", "Sorocaba", "Mauá", "Santos", "Diadema", "Jundiaí", "Carapicuíba", "Piracicaba", "Bauru", "São Vicente", "Itaquaquecetuba", "Franca", "Guarujá"],
  "MG": ["Belo Horizonte", "Uberlândia", "Contagem", "Juiz de Fora", "Betim", "Montes Claros", "Ribeirão das Neves", "Uberaba", "Governador Valadares", "Ipatinga", "Sete Lagoas", "Divinópolis", "Santa Luzia", "Ibirité", "Poços de Caldas", "Patos de Minas", "Teófilo Otoni", "Sabará", "Pouso Alegre", "Barbacena"],
};

const ESTADOS_BRASIL = [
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

const TIPOS_EMPRESA = [
  {
    id: "loja",
    titulo: "Loja",
    icone: "storefront",
    gradient: ["#667eea", "#764ba2"] as const,
  },
  {
    id: "professor",
    titulo: "Professor",
    icone: "school",
    gradient: ["#f093fb", "#f5576c"] as const,
  },
  {
    id: "academia",
    titulo: "Academia",
    icone: "business",
    gradient: ["#4facfe", "#00f2fe"] as const,
  },
  {
    id: "servico",
    titulo: "Serviço",
    icone: "construct",
    gradient: ["#43e97b", "#38f9d7"] as const,
  },
];

export default function CadastroEmpresaScreen() {
  const router = useRouter();
  const [tipoSelecionado, setTipoSelecionado] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  
  // Dados do formulário
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [endereco, setEndereco] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [showEstadoModal, setShowEstadoModal] = useState(false);
  const [showCidadeModal, setShowCidadeModal] = useState(false);
  
  const cidadesDisponiveis = estado ? ESTADOS_CIDADES[estado] || [] : [];

  async function handleSelectFoto() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (status !== "granted") {
      Alert.alert("Permissão negada", "Precisamos de acesso à galeria!");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setFoto(result.assets[0].uri);
    }
  }

  async function handleCadastro() {
    if (!tipoSelecionado) {
      Alert.alert("Atenção", "Selecione o tipo de empresa");
      return;
    }

    if (!nome || !telefone || !email || !senha) {
      Alert.alert("Atenção", "Preencha todos os campos obrigatórios");
      return;
    }

    if (senha.length < 6) {
      Alert.alert("Atenção", "A senha deve ter no mínimo 6 caracteres");
      return;
    }

    try {
      setLoading(true);

      // 1. Criar usuário no Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password: senha,
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error("Erro ao criar usuário");

      // 2. Upload da foto (se houver)
      let fotoUrl = null;
      if (foto) {
        try {
          fotoUrl = await uploadImage(foto, authData.user.id);
        } catch (uploadError) {
        }
      }

      // 3. Atualizar perfil no banco
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          name: nome,
          telefone,
          city: cidade,
          state: estado,
          endereco,
          foto_url: fotoUrl,
          tipo_conta: "empresa",
          tipo_empresa: tipoSelecionado,
        })
        .eq("id", authData.user.id);

      if (updateError) throw updateError;

      Alert.alert(
        "Sucesso!",
        "Conta criada com sucesso! Faça login para continuar.",
        [
          {
            text: "OK",
            onPress: () => router.replace("/empresa/login"),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert("Erro", error.message || "Não foi possível criar a conta");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header simples */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={28} color="#6D4AFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cadastro Empresa</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Seleção de Tipo */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tipo de Empresa</Text>
          <View style={styles.tiposGrid}>
            {TIPOS_EMPRESA.map((tipo) => (
              <TouchableOpacity
                key={tipo.id}
                onPress={() => setTipoSelecionado(tipo.id)}
                style={styles.tipoCard}
              >
                <LinearGradient
                  colors={
                    tipoSelecionado === tipo.id
                      ? tipo.gradient
                      : ["#f5f5f5", "#f5f5f5"]
                  }
                  style={styles.tipoGradient}
                >
                  <Ionicons
                    name={tipo.icone as any}
                    size={32}
                    color={tipoSelecionado === tipo.id ? "#FFF" : "#999"}
                  />
                  <Text
                    style={[
                      styles.tipoTitulo,
                      tipoSelecionado === tipo.id && styles.tipoTituloSelected,
                    ]}
                  >
                    {tipo.titulo}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Foto */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Foto do Perfil</Text>
          <TouchableOpacity 
            style={styles.fotoContainer}
            onPress={handleSelectFoto}
          >
            {foto ? (
              <Image source={{ uri: foto }} style={styles.fotoImage} />
            ) : (
              <View style={styles.fotoPlaceholder}>
                <LinearGradient
                  colors={["#667eea", "#764ba2"]}
                  style={styles.fotoGradient}
                >
                  <Ionicons name="camera" size={40} color="#FFF" />
                </LinearGradient>
              </View>
            )}
          </TouchableOpacity>
          <Text style={styles.fotoHint}>Toque para adicionar foto</Text>
        </View>

        {/* Formulário */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informações Básicas</Text>
          
          <View style={styles.inputContainer}>
            <Ionicons name="business-outline" size={20} color="#667eea" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Nome da Empresa"
              value={nome}
              onChangeText={setNome}
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputContainer}>
            <Ionicons name="call-outline" size={20} color="#667eea" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Telefone"
              value={telefone}
              onChangeText={setTelefone}
              keyboardType="phone-pad"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={20} color="#667eea" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={20} color="#667eea" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Senha (mínimo 6 caracteres)"
              value={senha}
              onChangeText={setSenha}
              secureTextEntry
              placeholderTextColor="#999"
            />
          </View>
        </View>

        {/* Localização */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Localização</Text>
          
          <View style={styles.inputContainer}>
            <Ionicons name="location-outline" size={20} color="#667eea" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Endereço"
              value={endereco}
              onChangeText={setEndereco}
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.row}>
            <TouchableOpacity 
              style={[styles.inputContainer, styles.inputHalf]}
              onPress={() => setShowEstadoModal(true)}
            >
              <Ionicons name="map-outline" size={20} color="#667eea" style={styles.inputIcon} />
              <Text style={[styles.pickerText, !estado && styles.pickerPlaceholder]}>
                {estado || "Estado"}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#999" />
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.inputContainer, styles.inputHalf]}
              onPress={() => {
                if (!estado) {
                  Alert.alert("Atenção", "Selecione o estado primeiro");
                  return;
                }
                setShowCidadeModal(true);
              }}
            >
              <Ionicons name="home-outline" size={20} color="#667eea" style={styles.inputIcon} />
              <Text style={[styles.pickerText, !cidade && styles.pickerPlaceholder]}>
                {cidade || "Cidade"}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#999" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Botão Cadastrar */}
        <TouchableOpacity
          style={styles.cadastrarButton}
          onPress={handleCadastro}
          disabled={loading}
        >
          <LinearGradient
            colors={["#667eea", "#764ba2"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.cadastrarGradient}
          >
            {loading ? (
              <Text style={styles.cadastrarText}>Cadastrando...</Text>
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={24} color="#FFF" />
                <Text style={styles.cadastrarText}>Criar Conta</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* Link para Login */}
        <TouchableOpacity
          style={styles.loginLink}
          onPress={() => router.push("/empresa/login" as any)}
        >
          <Text style={styles.loginLinkText}>
            Já tem uma conta? <Text style={styles.loginLinkBold}>Fazer Login</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal de Seleção de Estado */}
      <Modal
        visible={showEstadoModal}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecione o Estado</Text>
              <TouchableOpacity onPress={() => setShowEstadoModal(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalList}>
              {ESTADOS_BRASIL.map((est) => (
                <TouchableOpacity
                  key={est.sigla}
                  style={styles.modalItem}
                  onPress={() => {
                    setEstado(est.sigla);
                    setCidade("");
                    setShowEstadoModal(false);
                  }}
                >
                  <Text style={styles.modalItemText}>{est.nome} ({est.sigla})</Text>
                  {estado === est.sigla && (
                    <Ionicons name="checkmark" size={24} color="#667eea" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal de Seleção de Cidade */}
      <Modal
        visible={showCidadeModal}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecione a Cidade</Text>
              <TouchableOpacity onPress={() => setShowCidadeModal(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalList}>
              {cidadesDisponiveis.length > 0 ? (
                cidadesDisponiveis.map((cid) => (
                  <TouchableOpacity
                    key={cid}
                    style={styles.modalItem}
                    onPress={() => {
                      setCidade(cid);
                      setShowCidadeModal(false);
                    }}
                  >
                    <Text style={styles.modalItemText}>{cid}</Text>
                    {cidade === cid && (
                      <Ionicons name="checkmark" size={24} color="#667eea" />
                    )}
                  </TouchableOpacity>
                ))
              ) : (
                <Text style={styles.modalEmptyText}>Nenhuma cidade disponível</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#6D4AFF",
    flex: 1,
    textAlign: "center",
  },
  headerSpacer: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 15,
  },
  tiposGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  tipoCard: {
    width: "48%",
    borderRadius: 16,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  tipoGradient: {
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 120,
  },
  tipoTitulo: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: "600",
    color: "#999",
  },
  tipoTituloSelected: {
    color: "#FFF",
  },
  fotoContainer: {
    alignSelf: "center",
    marginBottom: 10,
  },
  fotoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: "hidden",
  },
  fotoGradient: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  fotoImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  fotoHint: {
    textAlign: "center",
    fontSize: 14,
    color: "#6B7280",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: 50,
    fontSize: 16,
    color: "#1F2937",
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  inputHalf: {
    flex: 1,
  },
  cadastrarButton: {
    marginTop: 10,
    marginBottom: 20,
    borderRadius: 12,
    overflow: "hidden",
    elevation: 4,
    shadowColor: "#667eea",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  cadastrarGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 10,
  },
  cadastrarText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFF",
  },
  loginLink: {
    alignItems: "center",
    paddingVertical: 15,
  },
  loginLinkText: {
    fontSize: 14,
    color: "#6B7280",
  },
  loginLinkBold: {
    fontWeight: "600",
    color: "#667eea",
  },
  pickerText: {
    flex: 1,
    fontSize: 16,
    color: "#1F2937",
    paddingVertical: 15,
  },
  pickerPlaceholder: {
    color: "#999",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  modalList: {
    padding: 10,
  },
  modalItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    borderRadius: 8,
    marginBottom: 5,
  },
  modalItemText: {
    fontSize: 16,
    color: "#1F2937",
  },
  modalEmptyText: {
    textAlign: "center",
    padding: 20,
    fontSize: 14,
    color: "#6B7280",
  },
});
