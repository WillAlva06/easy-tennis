// app/empresa/servico/perfil.tsx
// PERFIL PARA SERVIÇOS (Nutricionista, Personal, Médico, Fisioterapeuta, Psicólogo, etc.)
// 🆕 VERSÃO CORRIGIDA - Upload correto para Supabase Storage

import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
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
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';

export default function PerfilServiçoScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [userId, setUserId] = useState("");

  // Campos do perfil
  const [nome, setNome] = useState("");
  const [foto, setFoto] = useState(""); // URL do Supabase ou URI local temporário
  const [fotoSupabaseUrl, setFotoSupabaseUrl] = useState(""); // URL definitiva do Supabase
  const [tipoServico, setTipoServico] = useState("");
  const [especializacao, setEspecializacao] = useState("");
  const [precoMedio, setPrecoMedio] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [descricao, setDescricao] = useState("");
  const [areasAtendimento, setAreasAtendimento] = useState<string[]>([]);
  const [novaArea, setNovaArea] = useState("");

  useEffect(() => {
    carregarPerfil();
  }, []);

  async function carregarPerfil() {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      setUserId(user.id);

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) throw error;

      if (data) {
        setNome(data.name || "");
        const fotoUrl = data.foto_url || "";
        setFoto(fotoUrl);
        setFotoSupabaseUrl(fotoUrl);
        setTipoServico(data.categoria_servico || "");
        // servico_especialidades é array no banco, mas vamos usar como string separada por vírgula
        const especialidadesArray = data.servico_especialidades || [];
        setEspecializacao(Array.isArray(especialidadesArray) ? especialidadesArray.join(", ") : "");
        setPrecoMedio(data.servico_preco_medio?.toString() || "");
        setWhatsapp(data.servico_whatsapp || "");
        setDescricao(data.descricao || "");
      }

      // Buscar áreas de atendimento
      const { data: areasData, error: areasError } = await supabase
        .from("servico_areas_atuacao")
        .select("localizacao")
        .eq("servico_id", user.id);

      if (areasError) {
      } else if (areasData) {
        setAreasAtendimento(areasData.map((a) => a.localizacao));
      }
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar o perfil");
    } finally {
      setLoading(false);
    }
  }

  async function salvarPerfil() {
    if (!nome.trim()) {
      Alert.alert("Atenção", "O nome é obrigatório");
      return;
    }

    if (!tipoServico.trim()) {
      Alert.alert("Atenção", "O tipo de serviço é obrigatório");
      return;
    }

    try {
      setSaving(true);

      // 🆕 Se há foto local pendente de upload, fazer upload primeiro
      let urlFinal = fotoSupabaseUrl;
      if (foto && foto.startsWith('file://')) {
        const uploadedUrl = await uploadFotoParaSupabase(foto);
        if (uploadedUrl) {
          urlFinal = uploadedUrl;
          setFotoSupabaseUrl(uploadedUrl);
        }
      }

      // Atualizar perfil
      const updates = {
        name: nome.trim(),
        foto_url: urlFinal, // 🆕 Salva URL do Supabase, não URI local
        categoria_servico: tipoServico.trim(),
        // Converter string para array (separar por vírgula)
        servico_especialidades: especializacao.trim() ? [especializacao.trim()] : [],
        servico_preco_medio: precoMedio ? parseFloat(precoMedio) : null,
        servico_whatsapp: whatsapp.trim(),
        descricao: descricao.trim(),
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", userId);

      if (error) throw error;

      // Atualizar áreas de atendimento
      // 1. Deletar todas as áreas antigas
      await supabase
        .from("servico_areas_atuacao")
        .delete()
        .eq("servico_id", userId);

      // 2. Inserir novas áreas
      if (areasAtendimento.length > 0) {
        const areasToInsert = areasAtendimento.map((loc) => ({
          servico_id: userId,
          localizacao: loc,
        }));

        const { error: areasError } = await supabase
          .from("servico_areas_atuacao")
          .insert(areasToInsert);

        if (areasError) throw areasError;
      }

      Alert.alert("Sucesso", "Perfil atualizado com sucesso!");
      router.back();
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível salvar o perfil");
    } finally {
      setSaving(false);
    }
  }

  // 🆕 FUNÇÃO PARA FAZER UPLOAD DA FOTO PARA SUPABASE STORAGE
  async function uploadFotoParaSupabase(localUri: string): Promise<string | null> {
    try {
      setUploadingPhoto(true);

      // Ler o arquivo como base64
      const base64 = await FileSystem.readAsStringAsync(localUri, {
        encoding: 'base64',
      });

      // Gerar nome único para o arquivo
      const fileExt = localUri.split('.').pop()?.toLowerCase() || 'jpeg';
      const fileName = `${userId}-${Date.now()}.${fileExt}`;
      const filePath = fileName;

      // Converter base64 para ArrayBuffer
      const arrayBuffer = decode(base64);

      // Upload para Supabase Storage
      const { data, error } = await supabase.storage
        .from('avatars')
        .upload(filePath, arrayBuffer, {
          contentType: `image/${fileExt}`,
          upsert: true,
        });

      if (error) {
        throw error;
      }

      // Obter URL pública
      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      return urlData.publicUrl;

    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível fazer upload da foto. Tente novamente.");
      return null;
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function selecionarFoto() {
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
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        // 🆕 Salva URI local temporariamente para preview
        setFoto(result.assets[0].uri);
        Alert.alert(
          "Foto selecionada",
          "Lembre-se de salvar o perfil para confirmar a alteração"
        );
      }
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível selecionar a foto");
    }
  }

  function adicionarArea() {
    if (novaArea.trim()) {
      setAreasAtendimento([...areasAtendimento, novaArea.trim()]);
      setNovaArea("");
    }
  }

  function removerArea(index: number) {
    setAreasAtendimento(areasAtendimento.filter((_, i) => i !== index));
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Editar Perfil" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Editar Perfil" />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Foto */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Foto de Perfil</Text>
          <TouchableOpacity 
            style={styles.fotoContainer} 
            onPress={selecionarFoto}
            disabled={uploadingPhoto}
          >
            {foto ? (
              <Image source={{ uri: foto }} style={styles.foto} />
            ) : (
              <View style={styles.fotoPlaceholder}>
                {uploadingPhoto ? (
                  <ActivityIndicator size="large" color="#6D4AFF" />
                ) : (
                  <>
                    <Ionicons name="camera" size={40} color="#9CA3AF" />
                    <Text style={styles.fotoPlaceholderText}>Adicionar foto</Text>
                  </>
                )}
              </View>
            )}
            {uploadingPhoto && (
              <View style={styles.uploadingOverlay}>
                <ActivityIndicator size="large" color="#FFF" />
              </View>
            )}
          </TouchableOpacity>
          {uploadingPhoto && (
            <Text style={styles.uploadingText}>Fazendo upload...</Text>
          )}
        </View>

        {/* Nome */}
        <View style={styles.section}>
          <Text style={styles.label}>Nome *</Text>
          <TextInput
            style={styles.input}
            value={nome}
            onChangeText={setNome}
            placeholder="Nome do profissional ou empresa"
            placeholderTextColor="#9CA3AF"
          />
        </View>

        {/* Profissão */}
        <View style={styles.section}>
          <Text style={styles.label}>Profissão *</Text>
          <View style={styles.profissaoContainer}>
            {[
              { value: "nutricionista", label: "Nutricionista" },
              { value: "fisioterapeuta", label: "Fisioterapeuta" },
              { value: "educador_fisico", label: "Profissional de Educação Física" },
              { value: "medico", label: "Médico" },
              { value: "psicologo", label: "Psicólogo" },
              { value: "massagista", label: "Massagista ou Massoterapeuta" },
            ].map((prof) => (
              <TouchableOpacity
                key={prof.value}
                style={[
                  styles.profissaoButton,
                  tipoServico === prof.value && styles.profissaoButtonActive,
                ]}
                onPress={() => setTipoServico(prof.value)}
              >
                <Text
                  style={[
                    styles.profissaoButtonText,
                    tipoServico === prof.value && styles.profissaoButtonTextActive,
                  ]}
                >
                  {prof.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Campo oculto para manter compatibilidade */}
        <View style={{ display: 'none' }}>
          <TextInput
            style={styles.input}
            value={tipoServico}
            onChangeText={setTipoServico}
            placeholder="Ex: Nutricionista, Fisioterapeuta, Personal Trainer..."
            placeholderTextColor="#9CA3AF"
          />
        </View>

        {/* Áreas de Atendimento */}
        <View style={styles.section}>
          <Text style={styles.label}>Áreas de Atendimento</Text>
          
          {/* Lista de áreas */}
          {areasAtendimento.length > 0 && (
            <View style={styles.areasContainer}>
              {areasAtendimento.map((area, index) => (
                <View key={index} style={styles.areaChip}>
                  <Text style={styles.areaChipText}>{area}</Text>
                  <TouchableOpacity onPress={() => removerArea(index)}>
                    <Ionicons name="close-circle" size={20} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Input para adicionar nova área */}
          <View style={styles.addAreaContainer}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={novaArea}
              onChangeText={setNovaArea}
              placeholder="Ex: Barra da Tijuca, Méier..."
              placeholderTextColor="#9CA3AF"
              onSubmitEditing={adicionarArea}
            />
            <TouchableOpacity style={styles.addButton} onPress={adicionarArea}>
              <Ionicons name="add" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Especialização */}
        <View style={styles.section}>
          <Text style={styles.label}>Especialização</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={especializacao}
            onChangeText={setEspecializacao}
            placeholder="Ex: Nutrição para atletas de alto rendimento, Reabilitação de lesões esportivas..."
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        {/* Preço Médio */}
        <View style={styles.section}>
          <Text style={styles.label}>Preço Médio (R$)</Text>
          <TextInput
            style={styles.input}
            value={precoMedio}
            onChangeText={setPrecoMedio}
            placeholder="Ex: 150"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
          />
        </View>

        {/* WhatsApp */}
        <View style={styles.section}>
          <Text style={styles.label}>WhatsApp</Text>
          <TextInput
            style={styles.input}
            value={whatsapp}
            onChangeText={setWhatsapp}
            placeholder="(00) 00000-0000"
            placeholderTextColor="#9CA3AF"
            keyboardType="phone-pad"
          />
        </View>

        {/* Descrição */}
        <View style={styles.section}>
          <Text style={styles.label}>Descrição</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={descricao}
            onChangeText={setDescricao}
            placeholder="Conte um pouco sobre seu trabalho, experiência e diferenciais..."
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={6}
            textAlignVertical="top"
          />
        </View>

        {/* Botão Salvar */}
        <TouchableOpacity
          style={[styles.saveButton, (saving || uploadingPhoto) && styles.saveButtonDisabled]}
          onPress={salvarPerfil}
          disabled={saving || uploadingPhoto}
        >
          <Text style={styles.saveButtonText}>
            {saving ? "Salvando..." : uploadingPhoto ? "Fazendo upload..." : "Salvar Perfil"}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollView: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: "#1F2937",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  textArea: {
    minHeight: 100,
    paddingTop: 14,
  },
  fotoContainer: {
    alignSelf: "center",
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: "hidden",
    backgroundColor: "#F3F4F6",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    position: "relative",
  },
  foto: {
    width: "100%",
    height: "100%",
  },
  fotoPlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  fotoPlaceholderText: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 8,
  },
  uploadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  uploadingText: {
    textAlign: "center",
    marginTop: 8,
    fontSize: 14,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  profissaoContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  profissaoButton: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    minWidth: "48%",
    alignItems: "center",
  },
  profissaoButtonActive: {
    backgroundColor: "#EDE9FE",
    borderColor: "#6D4AFF",
  },
  profissaoButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  profissaoButtonTextActive: {
    color: "#6D4AFF",
  },
  areasContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  areaChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EDE9FE",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 6,
  },
  areaChipText: {
    fontSize: 14,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  addAreaContainer: {
    flexDirection: "row",
    gap: 8,
  },
  addButton: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    width: 50,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  saveButton: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },
});
