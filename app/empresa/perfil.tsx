import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import AppHeader from "../../components/AppHeader";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";
import { CITIES, ESTADOS } from "../../utils/cities";

const TIPO_EMPRESA_OPCOES = [
  { label: "Loja", value: "Loja" },
  { label: "Professor", value: "Professor" },
  { label: "Academia", value: "Academia" },
  { label: "Serviço", value: "Serviço" },
];

export default function EmpresaPerfilScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tipoEmpresa, setTipoEmpresa] = useState("");
  const [endereco, setEndereco] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [estado, setEstado] = useState("");
  const [cidade, setCidade] = useState("");
  const [instagram, setInstagram] = useState("");
  const [site, setSite] = useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) {
        return;
      }

      if (data) {
        setNome(data.name || "");
        setEmail(data.email || "");
        setTelefone(data.telefone || "");
        setTipoEmpresa(data.tipo_empresa || "");
        setEndereco(data.endereco || "");
        setNumero(data.numero || "");
        setComplemento(data.complemento || "");
        setEstado(data.state || "");
        setCidade(data.city || "");
        setInstagram(data.instagram || "");
        setSite(data.site || "");
      }
    } catch (err) {
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!nome || !email || !telefone) {
      Alert.alert("Atenção", "Preencha todos os campos obrigatórios");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          name: nome,
          email,
          telefone,
          tipo_empresa: tipoEmpresa,
          endereco,
          numero,
          complemento,
          state: estado,
          city: cidade,
          instagram,
          site,
          updated_at: new Date(),
        })
        .eq("id", user?.id);

      if (error) {
        Alert.alert("Erro", "Não foi possível salvar as alterações");
        return;
      }

      Alert.alert("Sucesso!", "Perfil atualizado com sucesso!");
      router.back();
    } catch (err) {
      Alert.alert("Erro", "Ocorreu um erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  const availableCities = estado && CITIES[estado] ? CITIES[estado] : [];

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meu Perfil" subtitle="Editar informações" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#7D3CFF" />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.container}>
        <AppHeader title="Meu Perfil" subtitle="Editar informações" showBack />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionTitle}>Informações Básicas</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nome da Empresa *</Text>
            <TextInput
              style={styles.input}
              placeholder="Nome da empresa"
              value={nome}
              onChangeText={setNome}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Tipo de Empresa</Text>
            <Dropdown
              data={TIPO_EMPRESA_OPCOES}
              labelField="label"
              valueField="value"
              value={tipoEmpresa}
              placeholder="Selecione o tipo"
              style={styles.dropdown}
              onChange={(item) => setTipoEmpresa(item.value)}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>E-mail *</Text>
            <TextInput
              style={styles.input}
              placeholder="email@empresa.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Telefone *</Text>
            <TextInput
              style={styles.input}
              placeholder="(00) 00000-0000"
              value={telefone}
              onChangeText={setTelefone}
              keyboardType="phone-pad"
            />
          </View>

          <Text style={styles.sectionTitle}>Endereço</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Rua/Avenida</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Rua das Flores"
              value={endereco}
              onChangeText={setEndereco}
            />
          </View>

          <View style={styles.inputRow}>
            <View style={[styles.inputGroup, { flex: 2 }]}>
              <Text style={styles.label}>Número</Text>
              <TextInput
                style={styles.input}
                placeholder="123"
                value={numero}
                onChangeText={setNumero}
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.inputGroup, { flex: 3 }]}>
              <Text style={styles.label}>Complemento</Text>
              <TextInput
                style={styles.input}
                placeholder="Sala 10"
                value={complemento}
                onChangeText={setComplemento}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Estado</Text>
            <Dropdown
              data={ESTADOS}
              labelField="label"
              valueField="value"
              value={estado}
              placeholder="Selecione o Estado"
              style={styles.dropdown}
              onChange={(item) => {
                setEstado(item.value);
                setCidade("");
              }}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Cidade</Text>
            {availableCities.length > 0 ? (
              <Dropdown
                data={availableCities}
                labelField="label"
                valueField="value"
                value={cidade}
                placeholder="Selecione a Cidade"
                style={styles.dropdown}
                onChange={(item) => setCidade(item.value)}
              />
            ) : (
              <TextInput
                style={styles.input}
                placeholder="Cidade"
                value={cidade}
                onChangeText={setCidade}
              />
            )}
          </View>

          <Text style={styles.sectionTitle}>Redes Sociais (opcional)</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Instagram</Text>
            <TextInput
              style={styles.input}
              placeholder="@suaempresa"
              value={instagram}
              onChangeText={setInstagram}
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Site</Text>
            <TextInput
              style={styles.input}
              placeholder="https://seusite.com.br"
              value={site}
              onChangeText={setSite}
              autoCapitalize="none"
              keyboardType="url"
            />
          </View>

          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSave}
            disabled={saving}
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFF" />
            <Text style={styles.saveButtonText}>
              {saving ? "Salvando..." : "Salvar Alterações"}
            </Text>
          </TouchableOpacity>
        </ScrollView>      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginTop: 10,
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputRow: {
    flexDirection: "row",
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#F1F3F6",
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
  },
  dropdown: {
    backgroundColor: "#F1F3F6",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    gap: 8,
  },
  saveButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
