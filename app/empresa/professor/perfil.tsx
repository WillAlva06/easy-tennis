// app/empresa/professor/perfil.tsx
// ATUALIZADO COM CATEGORIAS E ESPECIALIDADES SEPARADAS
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

// CATEGORIAS = Níveis de ensino
const CATEGORIAS = [
  "Avançado",
  "Intermediário A",
  "Intermediário B",
  "Intermediário C",
  "Básico",
  "Iniciante",
];

// ESPECIALIDADES = Tipos especiais de aula
const ESPECIALIDADES = [
  "Competição",
  "Infantil",
  "Adulto",
  "Melhor Idade",
  "Tênis de Duplas",
  "Preparação Física",
];

export default function PerfilProfessorScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [userId, setUserId] = useState("");

  // Campos do perfil
  const [nome, setNome] = useState("");
  const [foto, setFoto] = useState(""); // URL do Supabase ou URI local temporário
  const [fotoSupabaseUrl, setFotoSupabaseUrl] = useState(""); // URL definitiva do Supabase
  const [categorias, setCategorias] = useState<string[]>([]);
  const [especialidades, setEspecialidades] = useState<string[]>([]);
  const [chavePix, setChavePix] = useState("");
  const [precoHora, setPrecoHora] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [bio, setBio] = useState("");
  const [areasAtuacao, setAreasAtuacao] = useState<string[]>([]);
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
        setCategorias(data.professor_categorias || []);
        setEspecialidades(data.professor_especialidades || []);
        setChavePix(data.professor_chave_pix || "");
        setPrecoHora(data.professor_preco_hora?.toString() || "");
        setWhatsapp(data.professor_whatsapp || "");
        setBio(data.bio || "");
      }

      // Buscar áreas de atuação
      const { data: areasData, error: areasError } = await supabase
        .from("professor_areas_atuacao")
        .select("localizacao")
        .eq("professor_id", user.id);

      if (areasError) {
      } else if (areasData) {
        setAreasAtuacao(areasData.map((a) => a.localizacao));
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
        professor_categorias: categorias,
        professor_especialidades: especialidades,
        professor_chave_pix: chavePix.trim(),
        professor_preco_hora: precoHora ? parseFloat(precoHora) : null,
        professor_whatsapp: whatsapp.trim(),
        bio: bio.trim(),
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", userId);

      if (error) throw error;

      // Atualizar áreas de atuação
      // 1. Deletar todas as áreas antigas
      await supabase
        .from("professor_areas_atuacao")
        .delete()
        .eq("professor_id", userId);

      // 2. Inserir novas áreas
      if (areasAtuacao.length > 0) {
        const areasToInsert = areasAtuacao.map((loc) => ({
          professor_id: userId,
          localizacao: loc,
        }));

        const { error: areasError } = await supabase
          .from("professor_areas_atuacao")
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

  function toggleCategoria(cat: string) {
    if (categorias.includes(cat)) {
      setCategorias(categorias.filter((c) => c !== cat));
    } else {
      setCategorias([...categorias, cat]);
    }
  }

  function toggleEspecialidade(esp: string) {
    if (especialidades.includes(esp)) {
      setEspecialidades(especialidades.filter((e) => e !== esp));
    } else {
      setEspecialidades([...especialidades, esp]);
    }
  }

  function adicionarArea() {
    if (!novaArea.trim()) {
      Alert.alert("Atenção", "Digite o nome da área de atuação");
      return;
    }

    if (areasAtuacao.length >= 5) {
      Alert.alert("Limite atingido", "Você pode adicionar no máximo 5 áreas de atuação");
      return;
    }

    if (areasAtuacao.includes(novaArea.trim())) {
      Alert.alert("Atenção", "Esta área já foi adicionada");
      return;
    }

    setAreasAtuacao([...areasAtuacao, novaArea.trim()]);
    setNovaArea("");
  }

  function removerArea(area: string) {
    setAreasAtuacao(areasAtuacao.filter((a) => a !== area));
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Meu Perfil" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Meu Perfil"
        subtitle="Edite suas informações profissionais"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Foto */}
        <View style={styles.fotoContainer}>
          <TouchableOpacity 
            style={styles.fotoWrapper} 
            onPress={selecionarFoto}
            disabled={uploadingPhoto}
          >
            {foto ? (
              <Image source={{ uri: foto }} style={styles.foto} />
            ) : (
              <View style={styles.fotoPlaceholder}>
                <Ionicons name="person" size={48} color="#9CA3AF" />
              </View>
            )}
            <View style={styles.fotoEditBadge}>
              {uploadingPhoto ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Ionicons name="camera" size={16} color="#FFF" />
              )}
            </View>
          </TouchableOpacity>
          <Text style={styles.fotoLabel}>
            {uploadingPhoto ? "Fazendo upload..." : "Toque para alterar a foto"}
          </Text>
        </View>

        {/* Nome */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Nome Completo *</Text>
          <TextInput
            style={styles.input}
            placeholder="Seu nome completo"
            value={nome}
            onChangeText={setNome}
          />
        </View>

        {/* Áreas de Atuação */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Áreas de Atuação</Text>
          <Text style={styles.hint}>
            Adicione até 5 locais onde você atua (bairros, clubes, parques)
          </Text>

          {areasAtuacao.map((area, index) => (
            <View key={index} style={styles.areaItem}>
              <Text style={styles.areaItemText}>{area}</Text>
              <TouchableOpacity onPress={() => removerArea(area)}>
                <Ionicons name="close-circle" size={24} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))}

          {areasAtuacao.length < 5 && (
            <View style={styles.addAreaRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Ex: Barra da Tijuca"
                value={novaArea}
                onChangeText={setNovaArea}
              />
              <TouchableOpacity
                style={styles.addButton}
                onPress={adicionarArea}
              >
                <Ionicons name="add-circle" size={28} color="#6D4AFF" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Categorias que Ensina */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Categorias que Ensina</Text>
          <Text style={styles.hint}>Selecione os níveis de alunos que você atende</Text>
          <View style={styles.chipsContainer}>
            {CATEGORIAS.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.chip,
                  categorias.includes(cat) && styles.chipSelected,
                ]}
                onPress={() => toggleCategoria(cat)}
              >
                <Text
                  style={[
                    styles.chipText,
                    categorias.includes(cat) && styles.chipTextSelected,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Especialidades Adicionais */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Especialidades Adicionais</Text>
          <Text style={styles.hint}>Selecione especializações extras (opcional)</Text>
          <View style={styles.chipsContainer}>
            {ESPECIALIDADES.map((esp) => (
              <TouchableOpacity
                key={esp}
                style={[
                  styles.chip,
                  especialidades.includes(esp) && styles.chipSelected,
                ]}
                onPress={() => toggleEspecialidade(esp)}
              >
                <Text
                  style={[
                    styles.chipText,
                    especialidades.includes(esp) && styles.chipTextSelected,
                  ]}
                >
                  {esp}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Chave PIX */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Chave PIX</Text>
          <TextInput
            style={styles.input}
            placeholder="CPF, Email, Telefone ou Chave Aleatória"
            value={chavePix}
            onChangeText={setChavePix}
          />
        </View>

        {/* Preço por Hora */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Preço por Hora (R$)</Text>
          <TextInput
            style={styles.input}
            placeholder="120"
            value={precoHora}
            onChangeText={setPrecoHora}
            keyboardType="decimal-pad"
          />
        </View>

        {/* WhatsApp */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>WhatsApp</Text>
          <TextInput
            style={styles.input}
            placeholder="21980386780"
            value={whatsapp}
            onChangeText={setWhatsapp}
            keyboardType="phone-pad"
          />
        </View>

        {/* Bio */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Sobre Você</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Conte um pouco sobre sua experiência como professor de tênis..."
            value={bio}
            onChangeText={setBio}
            multiline
            numberOfLines={4}
          />
        </View>

        {/* Botão Salvar */}
        <TouchableOpacity
          style={[styles.saveButton, (saving || uploadingPhoto) && styles.saveButtonDisabled]}
          onPress={salvarPerfil}
          disabled={saving || uploadingPhoto}
        >
          {(saving || uploadingPhoto) ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={24} color="#FFF" />
              <Text style={styles.saveButtonText}>Salvar Perfil</Text>
            </>
          )}
        </TouchableOpacity>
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
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  fotoContainer: {
    alignItems: "center",
    marginBottom: 24,
  },
  fotoWrapper: {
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
  fotoEditBadge: {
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
    borderColor: "#FFF",
  },
  fotoLabel: {
    marginTop: 8,
    fontSize: 14,
    color: "#6B7280",
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 8,
  },
  hint: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: "#111827",
  },
  textArea: {
    minHeight: 100,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  chipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#D1D5DB",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  chipSelected: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  chipText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  chipTextSelected: {
    color: "#FFF",
  },
  areaItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  areaItemText: {
    fontSize: 15,
    color: "#111827",
    flex: 1,
  },
  addAreaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addButton: {
    padding: 4,
  },
  saveButton: {
    backgroundColor: "#6D4AFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 12,
    gap: 8,
    marginTop: 20,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
  },
});
