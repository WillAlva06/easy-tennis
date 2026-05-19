// app/edit-profile/index.tsx

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import { Dropdown } from "react-native-element-dropdown";
import AppHeader from "../../components/AppHeader";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";
import { CITIES, ESTADOS } from "../../utils/cities";
import { converterParaWhatsApp } from "../../utils/whatsapp_formatter";

const categorias = [
  "Avançado",
  "Intermediário A",
  "Intermediário B",
  "Intermediário C",
  "Básico",
  "Iniciante",
].map((v) => ({ label: v, value: v }));

const forehandOptions = [
  { label: "Destro", value: "Destro" },
  { label: "Canhoto", value: "Canhoto" },
];

const backhandOptions = [
  { label: "Uma mão", value: "Uma mão" },
  { label: "Duas mãos", value: "Duas mãos" },
];

const generoOptions = [
  { label: "Masculino", value: "masculino" },
  { label: "Feminino", value: "feminino" },
  { label: "Outro", value: "outro" },
  { label: "Prefiro não informar", value: "nao_informado" },
];

export default function EditProfile() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [loading, setLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [telefone, setTelefone] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [forehand, setForehand] = useState("");
  const [backhand, setBackhand] = useState("");
  const [racket, setRacket] = useState("");
  const [genero, setGenero] = useState("");
  const [dia, setDia] = useState("");
  const [mes, setMes] = useState("");
  const [ano, setAno] = useState("");
  const [fotoUrl, setFotoUrl] = useState("");

  // Estados para alterar senha
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState("");
  const [mostrarSenhaAtual, setMostrarSenhaAtual] = useState(false);
  const [mostrarNovaSenha, setMostrarNovaSenha] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  const [alterandoSenha, setAlterandoSenha] = useState(false);

  /* ======================================================
        CARREGAR PERFIL EXISTENTE
  ====================================================== */
  useEffect(() => {
    async function load() {
      if (!userId) return;

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      if (error) return;

      if (data) {
        setName(data.name ?? "");
        setUsername(data.username ?? "");
        setTelefone(data.telefone ?? "");
        setState(data.estado ?? data.state ?? "");
        setCity(data.cidade ?? data.city ?? "");
        setCategory(data.categoria ?? data.category ?? "");
        setForehand(data.forehand ?? "");
        setBackhand(data.backhand ?? "");
        setRacket(data.racket ?? "");
        setGenero(data.genero ?? "");
        if (data.data_nascimento) {
          const [y, m, d] = data.data_nascimento.split("-");
          setAno(y);
          setMes(m);
          setDia(d);
        }
        // Ignorar avatar_* — tratar como sem foto
        const url = data.foto_url ?? "";
        setFotoUrl(url.startsWith("avatar_") ? "" : url);
      }
    }

    load();
  }, [userId]);

  /* ======================================================
        FORMATAR TELEFONE
  ====================================================== */
  function formatTelefone(text: string) {
    const cleaned = text.replace(/\D/g, "");
    if (cleaned.length <= 2) return cleaned;
    if (cleaned.length <= 7) return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2)}`;
    if (cleaned.length <= 11) return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`;
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7, 11)}`;
  }

  /* ======================================================
        DELETAR CONTA
  ====================================================== */
  async function handleDeleteAccount() {
    Alert.alert(
      "⚠️ Deletar Conta",
      "Tem certeza que deseja deletar sua conta? Esta ação é IRREVERSÍVEL e todos os seus dados serão permanentemente removidos:\n\n• Perfil e estatísticas\n• Histórico de partidas\n• Rankings e torneios\n• Conquistas e XP\n• Todos os dados pessoais",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Deletar",
          style: "destructive",
          onPress: () => {
            Alert.alert(
              "🚨 Última Confirmação",
              "Digite DELETAR para confirmar a exclusão permanente da sua conta.",
              [
                { text: "Cancelar", style: "cancel" },
                {
                  text: "Confirmar Exclusão",
                  style: "destructive",
                  onPress: async () => {
                    try {
                      setLoading(true);
                      const { data, error } = await supabase.rpc("delete_user_account");
                      if (error) throw error;
                      if (data && data.success) {
                        Alert.alert("✅ Conta Deletada", "Sua conta foi deletada com sucesso. Sentiremos sua falta!", [
                          {
                            text: "OK",
                            onPress: () => {
                              supabase.auth.signOut();
                              router.replace("/auth/login");
                            },
                          },
                        ]);
                      } else {
                        throw new Error(data?.error || "Erro ao deletar conta");
                      }
                    } catch (error: any) {
                      Alert.alert("Erro", error.message);
                    } finally {
                      setLoading(false);
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  }

  /* ======================================================
        ALTERAR SENHA
  ====================================================== */
  async function alterarSenha() {
    if (!senhaAtual || !novaSenha || !confirmarNovaSenha) {
      Alert.alert("Atenção", "Preencha todos os campos de senha.");
      return;
    }
    if (novaSenha.length < 6) {
      Alert.alert("Atenção", "A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (novaSenha !== confirmarNovaSenha) {
      Alert.alert("Atenção", "As senhas não coincidem.");
      return;
    }

    setAlterandoSenha(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user?.email || "",
        password: senhaAtual,
      });
      if (signInError) {
        Alert.alert("Erro", "Senha atual incorreta.");
        setAlterandoSenha(false);
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: novaSenha });
      if (updateError) {
        Alert.alert("Erro", "Não foi possível alterar a senha: " + updateError.message);
        setAlterandoSenha(false);
        return;
      }
      Alert.alert("Sucesso!", "Senha alterada com sucesso!");
      setSenhaAtual("");
      setNovaSenha("");
      setConfirmarNovaSenha("");
    } catch (error: any) {
      Alert.alert("Erro", error.message);
    } finally {
      setAlterandoSenha(false);
    }
  }

  /* ======================================================
        SALVAR PERFIL
  ====================================================== */
  async function saveProfile() {
    if (!name) {
      Alert.alert("Atenção", "Insira seu nome.");
      return;
    }

    setLoading(true);

    let finalUsername = username;
    if (!finalUsername || finalUsername.trim() === "") {
      finalUsername = name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_|_$/g, "")
        .substring(0, 15);
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      finalUsername = finalUsername + "_" + randomNum;
    }

    const payload = {
      id: userId,
      name,
      username: finalUsername,
      telefone: telefone || null,
      whatsapp: telefone ? converterParaWhatsApp(telefone) : null,
      estado: state,
      cidade: city,
      categoria: category,
      forehand,
      backhand,
      racket,
      genero: genero || null,
      data_nascimento:
        dia && mes && ano
          ? `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`
          : null,
      foto_url: fotoUrl || null,
      updated_at: new Date(),
    };

    const { error } = await supabase
      .from("profiles")
      .upsert(payload, { onConflict: "id" });

    setLoading(false);

    if (error) {
      Alert.alert("Erro", "Não foi possível salvar. " + error.message);
      return;
    }

    Alert.alert("Sucesso", "Perfil atualizado!");
    router.back();
  }

  /* ======================================================
        ESCOLHER FOTO DA GALERIA E FAZER UPLOAD
  ====================================================== */
  async function escolherFoto() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permissão negada", "Precisamos de acesso à galeria");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const imageUri = result.assets[0].uri;
      try {
        setUploadingPhoto(true);
        const base64 = await FileSystem.readAsStringAsync(imageUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const arrayBuffer = decode(base64);
        const fileExt = imageUri.split(".").pop();
        const fileName = `${userId}_${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(fileName, arrayBuffer, {
            contentType: `image/${fileExt}`,
            upsert: true,
          });
        if (uploadError) {
          Alert.alert("Erro no Upload", `Não foi possível fazer upload da foto: ${uploadError.message}`);
          setUploadingPhoto(false);
          return;
        }
        const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(fileName);
        setFotoUrl(urlData.publicUrl);
        setUploadingPhoto(false);
        Alert.alert("Sucesso", "Foto enviada com sucesso! Clique em Salvar para atualizar seu perfil.");
      } catch (error) {
        Alert.alert("Erro", `Não foi possível processar a imagem: ${error}`);
        setUploadingPhoto(false);
      }
    }
  }

  /* ======================================================
        RENDERIZAR FOTO (IMAGEM REAL OU ÍCONE PERSON)
  ====================================================== */
  function renderAvatar(url: string, size: number = 120) {
    if (url && (url.startsWith("http") || url.startsWith("file") || url.includes("supabase"))) {
      return (
        <Image
          source={{ uri: url }}
          style={[styles.photoImage, { width: size, height: size, borderRadius: size / 2 }]}
        />
      );
    }
    return (
      <View style={[styles.photoPlaceholder, { width: size, height: size, borderRadius: size / 2 }]}>
        <Ionicons name="person" size={size * 0.5} color="#D1D5DB" />
      </View>
    );
  }

  /* ======================================================
        CIDADES DISPONÍVEIS PARA O ESTADO SELECIONADO
  ====================================================== */
  const availableCities = state && CITIES[state] ? CITIES[state] : [];

  return (
    <View style={{ flex: 1, backgroundColor: "#FFF" }}>
      <AppHeader
        title="Editar Perfil"
        subtitle="Atualize suas informações"
        showBack
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* SEÇÃO DE FOTO */}
        <View style={styles.photoSection}>
          <Text style={styles.sectionTitle}>Foto de Perfil</Text>

          {/* Preview da Foto */}
          <View style={styles.photoPreview}>
            {renderAvatar(fotoUrl, 120)}
          </View>

          {/* Botão de Ação */}
          <View style={styles.photoButtons}>
            <TouchableOpacity
              style={[styles.photoButton, uploadingPhoto && styles.photoButtonDisabled]}
              onPress={escolherFoto}
              disabled={uploadingPhoto}
            >
              {uploadingPhoto ? (
                <>
                  <ActivityIndicator size="small" color="#6D4AFF" />
                  <Text style={styles.photoButtonText}>Enviando...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="image-outline" size={20} color="#6D4AFF" />
                  <Text style={styles.photoButtonText}>Escolher Foto</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {fotoUrl && (
            <TouchableOpacity
              style={styles.removePhotoButton}
              onPress={() => setFotoUrl("")}
            >
              <Ionicons name="trash-outline" size={16} color="#EF4444" />
              <Text style={styles.removePhotoText}>Remover Foto</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.sectionTitle}>Informações pessoais</Text>

        <TextInput
          style={styles.input}
          placeholder="Nome completo"
          value={name}
          onChangeText={setName}
        />

        <TextInput
          style={styles.input}
          placeholder="Telefone (WhatsApp)"
          value={telefone}
          onChangeText={(text) => setTelefone(formatTelefone(text))}
          keyboardType="phone-pad"
          maxLength={15}
        />
        <Text style={styles.hint}>Usado para contato quando alguém aceitar seu convite</Text>

        {/* ESTADO */}
        <Dropdown
          data={ESTADOS}
          labelField="label"
          valueField="value"
          value={state}
          placeholder="Selecione o Estado"
          style={styles.dropdown}
          onChange={(item) => {
            setState(item.value);
            setCity("");
          }}
        />

        {/* CIDADE */}
        {availableCities.length > 0 ? (
          <Dropdown
            data={availableCities}
            labelField="label"
            valueField="value"
            value={city}
            placeholder="Selecione a Cidade"
            style={styles.dropdown}
            onChange={(item) => setCity(item.value)}
          />
        ) : (
          <TextInput
            style={styles.input}
            placeholder="Cidade"
            value={city}
            onChangeText={setCity}
          />
        )}

        {/* GÊNERO */}
        <Dropdown
          data={generoOptions}
          labelField="label"
          valueField="value"
          value={genero}
          placeholder="Gênero"
          style={styles.dropdown}
          onChange={(item) => setGenero(item.value)}
        />

        {/* DATA DE NASCIMENTO */}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Dia"
            value={dia}
            onChangeText={(text) => {
              const cleaned = text.replace(/\D/g, "");
              if (cleaned.length <= 2 && parseInt(cleaned || "0") <= 31) setDia(cleaned);
            }}
            keyboardType="number-pad"
            maxLength={2}
          />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Mês"
            value={mes}
            onChangeText={(text) => {
              const cleaned = text.replace(/\D/g, "");
              if (cleaned.length <= 2 && parseInt(cleaned || "0") <= 12) setMes(cleaned);
            }}
            keyboardType="number-pad"
            maxLength={2}
          />
          <TextInput
            style={[styles.input, { flex: 2 }]}
            placeholder="Ano"
            value={ano}
            onChangeText={(text) => {
              const cleaned = text.replace(/\D/g, "");
              if (cleaned.length <= 4) setAno(cleaned);
            }}
            keyboardType="number-pad"
            maxLength={4}
          />
        </View>
        <Text style={styles.hint}>Data de nascimento (DD MM AAAA)</Text>

        <Text style={styles.sectionTitle}>Informações do atleta</Text>

        <Dropdown
          data={categorias}
          labelField="label"
          valueField="value"
          value={category}
          placeholder="Categoria"
          style={styles.dropdown}
          onChange={(item) => setCategory(item.value)}
        />

        <Dropdown
          data={forehandOptions}
          labelField="label"
          valueField="value"
          value={forehand}
          placeholder="Forehand"
          style={styles.dropdown}
          onChange={(item) => setForehand(item.value)}
        />

        <Dropdown
          data={backhandOptions}
          labelField="label"
          valueField="value"
          value={backhand}
          placeholder="Backhand"
          style={styles.dropdown}
          onChange={(item) => setBackhand(item.value)}
        />

        <Text style={styles.sectionTitle}>Equipamento</Text>

        <TextInput
          style={styles.input}
          placeholder="Raquete usada"
          value={racket}
          onChangeText={setRacket}
        />

        {/* BOTÃO SALVAR */}
        <TouchableOpacity
          onPress={saveProfile}
          style={styles.saveButton}
          disabled={loading}
        >
          <Text style={styles.saveButtonText}>
            {loading ? "Salvando..." : "Salvar alterações"}
          </Text>
        </TouchableOpacity>

        {/* SEÇÃO: NOTIFICAÇÕES */}
        <View style={styles.notificationsSection}>
          <Text style={styles.sectionTitle}>Notificações</Text>
          <TouchableOpacity
            style={styles.notificationsButton}
            onPress={() => router.push("/configuracoes/notificacoes" as any)}
          >
            <View style={styles.notificationsButtonContent}>
              <View style={styles.notificationsIconContainer}>
                <Ionicons name="notifications" size={24} color="#6D4AFF" />
              </View>
              <View style={styles.notificationsTextContainer}>
                <Text style={styles.notificationsButtonTitle}>Preferências de Notificações</Text>
                <Text style={styles.notificationsButtonSubtitle}>Escolha quais notificações deseja receber</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#D1D5DB" />
          </TouchableOpacity>
        </View>

        {/* SEÇÃO DE ALTERAR SENHA */}
        <View style={styles.passwordSection}>
          <Text style={styles.passwordTitle}>🔒 Alterar Senha</Text>
          <Text style={styles.passwordDescription}>
            Para alterar sua senha, preencha os campos abaixo.
          </Text>

          <View style={styles.passwordInputContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Senha atual"
              value={senhaAtual}
              onChangeText={setSenhaAtual}
              secureTextEntry={!mostrarSenhaAtual}
              autoCapitalize="none"
            />
            <TouchableOpacity style={styles.eyeButton} onPress={() => setMostrarSenhaAtual(!mostrarSenhaAtual)}>
              <Ionicons name={mostrarSenhaAtual ? "eye-off-outline" : "eye-outline"} size={22} color="#999" />
            </TouchableOpacity>
          </View>

          <View style={styles.passwordInputContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Nova senha (mínimo 6 caracteres)"
              value={novaSenha}
              onChangeText={setNovaSenha}
              secureTextEntry={!mostrarNovaSenha}
              autoCapitalize="none"
            />
            <TouchableOpacity style={styles.eyeButton} onPress={() => setMostrarNovaSenha(!mostrarNovaSenha)}>
              <Ionicons name={mostrarNovaSenha ? "eye-off-outline" : "eye-outline"} size={22} color="#999" />
            </TouchableOpacity>
          </View>

          <View style={styles.passwordInputContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Confirmar nova senha"
              value={confirmarNovaSenha}
              onChangeText={setConfirmarNovaSenha}
              secureTextEntry={!mostrarConfirmarSenha}
              autoCapitalize="none"
            />
            <TouchableOpacity style={styles.eyeButton} onPress={() => setMostrarConfirmarSenha(!mostrarConfirmarSenha)}>
              <Ionicons name={mostrarConfirmarSenha ? "eye-off-outline" : "eye-outline"} size={22} color="#999" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.changePasswordButton}
            onPress={alterarSenha}
            disabled={alterandoSenha}
          >
            <Ionicons name="lock-closed-outline" size={20} color="#FFF" />
            <Text style={styles.changePasswordButtonText}>
              {alterandoSenha ? "Alterando..." : "Alterar Senha"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ZONA DE PERIGO - DELETAR CONTA */}
        <View style={styles.dangerZone}>
          <Text style={styles.dangerTitle}>⚠️ Zona de Perigo</Text>
          <Text style={styles.dangerDescription}>
            Deletar sua conta é uma ação irreversível. Todos os seus dados serão permanentemente removidos.
          </Text>
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={handleDeleteAccount}
            disabled={loading}
          >
            <Ionicons name="trash-outline" size={20} color="#FFF" />
            <Text style={styles.deleteButtonText}>Deletar Minha Conta</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

/* ======================================================
      ESTILOS
====================================================== */
const styles = StyleSheet.create({
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 20,
    marginBottom: 10,
    color: "#333",
  },
  input: {
    backgroundColor: "#F1F3F6",
    padding: 14,
    borderRadius: 10,
    marginBottom: 12,
    fontSize: 16,
  },
  hint: {
    fontSize: 12,
    color: "#999",
    marginTop: -8,
    marginBottom: 12,
  },
  dropdown: {
    backgroundColor: "#F1F3F6",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 12,
  },
  saveButton: {
    backgroundColor: "#6D4AFF",
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
  },
  saveButtonText: {
    color: "#FFF",
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
  },
  photoSection: {
    alignItems: "center",
    marginBottom: 24,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  photoPreview: {
    marginVertical: 16,
  },
  photoImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: "#6D4AFF",
  },
  photoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
  },
  photoButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  photoButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#6D4AFF",
    backgroundColor: "#F5F3FF",
  },
  photoButtonDisabled: {
    opacity: 0.5,
    borderColor: "#CCC",
  },
  photoButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  removePhotoButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  removePhotoText: {
    fontSize: 13,
    color: "#EF4444",
  },
  notificationsSection: {
    marginTop: 20,
    marginBottom: 20,
  },
  notificationsButton: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 12,
  },
  notificationsButtonContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  notificationsIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  notificationsTextContainer: {
    flex: 1,
  },
  notificationsButtonTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  notificationsButtonSubtitle: {
    fontSize: 13,
    color: "#6B7280",
  },
  dangerZone: {
    marginTop: 40,
    padding: 20,
    backgroundColor: "#FEF2F2",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  dangerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#DC2626",
    marginBottom: 8,
  },
  dangerDescription: {
    fontSize: 14,
    color: "#991B1B",
    marginBottom: 16,
    lineHeight: 20,
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#DC2626",
    padding: 16,
    borderRadius: 8,
    gap: 8,
  },
  deleteButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  passwordSection: {
    marginTop: 32,
    padding: 20,
    backgroundColor: "#F0F9FF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  passwordTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1E40AF",
    marginBottom: 8,
  },
  passwordDescription: {
    fontSize: 14,
    color: "#1E3A8A",
    marginBottom: 16,
    lineHeight: 20,
  },
  passwordInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  passwordInput: {
    flex: 1,
    padding: 14,
    fontSize: 16,
  },
  eyeButton: {
    padding: 14,
  },
  changePasswordButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1E40AF",
    padding: 16,
    borderRadius: 8,
    gap: 8,
    marginTop: 8,
  },
  changePasswordButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
