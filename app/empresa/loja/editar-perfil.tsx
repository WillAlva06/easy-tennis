import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import AppHeader from "@/components/AppHeader";

const ESTADOS_BRASILEIROS = [
  { label: "Selecione um estado", value: "" },
  { label: "Acre (AC)", value: "AC" },
  { label: "Alagoas (AL)", value: "AL" },
  { label: "Amapá (AP)", value: "AP" },
  { label: "Amazonas (AM)", value: "AM" },
  { label: "Bahia (BA)", value: "BA" },
  { label: "Ceará (CE)", value: "CE" },
  { label: "Distrito Federal (DF)", value: "DF" },
  { label: "Espírito Santo (ES)", value: "ES" },
  { label: "Goiás (GO)", value: "GO" },
  { label: "Maranhão (MA)", value: "MA" },
  { label: "Mato Grosso (MT)", value: "MT" },
  { label: "Mato Grosso do Sul (MS)", value: "MS" },
  { label: "Minas Gerais (MG)", value: "MG" },
  { label: "Pará (PA)", value: "PA" },
  { label: "Paraíba (PB)", value: "PB" },
  { label: "Paraná (PR)", value: "PR" },
  { label: "Pernambuco (PE)", value: "PE" },
  { label: "Piauí (PI)", value: "PI" },
  { label: "Rio de Janeiro (RJ)", value: "RJ" },
  { label: "Rio Grande do Norte (RN)", value: "RN" },
  { label: "Rio Grande do Sul (RS)", value: "RS" },
  { label: "Rondônia (RO)", value: "RO" },
  { label: "Roraima (RR)", value: "RR" },
  { label: "Santa Catarina (SC)", value: "SC" },
  { label: "São Paulo (SP)", value: "SP" },
  { label: "Sergipe (SE)", value: "SE" },
  { label: "Tocantins (TO)", value: "TO" },
];

export default function EditarPerfilLoja() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    foto_url: "",
    telefone: "",
    whatsapp: "",
    endereco: "",
    cidade: "",
    estado: "",
    horario_funcionamento: "",
    descricao: "",
  });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/(tabs)/profile" as any);
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) throw error;

      if (profile) {
        setFormData({
          name: profile.name || "",
          foto_url: profile.foto_url || "",
          telefone: profile.telefone || "",
          whatsapp: profile.whatsapp || "",
          endereco: profile.endereco || "",
          cidade: profile.city || "",
          estado: profile.state || "",
          horario_funcionamento: profile.horario_funcionamento || "",
          descricao: profile.descricao || "",
        });
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar o perfil");
    } finally {
      setLoading(false);
    }
  };

  const formatWhatsApp = (text: string) => {
    // Remove tudo que não é número
    const numbers = text.replace(/\D/g, "");

    // Formata: (XX) XXXXX-XXXX
    if (numbers.length <= 2) {
      return numbers;
    } else if (numbers.length <= 7) {
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`;
    } else if (numbers.length <= 11) {
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7)}`;
    } else {
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7, 11)}`;
    }
  };

  const handleWhatsAppChange = (text: string) => {
    const formatted = formatWhatsApp(text);
    setFormData({ ...formData, whatsapp: formatted });
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Permissão necessária",
          "Precisamos de acesso à galeria para selecionar uma imagem"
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
        await uploadImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível selecionar a imagem");
    }
  };

  const uploadImage = async (uri: string) => {
    try {
      setUploadingImage(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const response = await fetch(uri);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();

      const fileExt = uri.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `logos/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("promocoes")
        .upload(filePath, arrayBuffer, {
          contentType: `image/${fileExt}`,
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("promocoes").getPublicUrl(filePath);

      setFormData({ ...formData, foto_url: publicUrl });
      Alert.alert("Sucesso", "Logo atualizado com sucesso!");
    } catch (error) {
      Alert.alert("Erro", "Não foi possível fazer upload da imagem");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async () => {
    try {
      // Validações
      if (!formData.name.trim()) {
        Alert.alert("Atenção", "O nome da loja é obrigatório");
        return;
      }

      if (!formData.whatsapp.trim()) {
        Alert.alert("Atenção", "O WhatsApp é obrigatório");
        return;
      }

      if (!formData.estado) {
        Alert.alert("Atenção", "Selecione um estado");
        return;
      }

      if (!formData.cidade.trim()) {
        Alert.alert("Atenção", "A cidade é obrigatória");
        return;
      }

      setSaving(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { error } = await supabase
        .from("profiles")
        .update({
          name: formData.name.trim(),
          foto_url: formData.foto_url,
          telefone: formData.telefone.trim(),
          whatsapp: formData.whatsapp.trim(),
          endereco: formData.endereco.trim(),
          city: formData.cidade.trim(),
          state: formData.estado,
          horario_funcionamento: formData.horario_funcionamento.trim(),
          descricao: formData.descricao.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (error) throw error;

      Alert.alert("Sucesso", "Perfil atualizado com sucesso!", [
        {
          text: "OK",
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível salvar o perfil");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#10b981" />
        <Text style={styles.loadingText}>Carregando perfil...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Editar Perfil da Loja" showBack />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Card de Logo */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Logo da Loja</Text>
          <TouchableOpacity
            style={styles.imagePickerButton}
            onPress={pickImage}
            disabled={uploadingImage}
          >
            {formData.foto_url ? (
              <Image source={{ uri: formData.foto_url }} style={styles.logo} />
            ) : (
              <View style={styles.placeholderLogo}>
                <Ionicons name="image-outline" size={48} color="#9ca3af" />
                <Text style={styles.placeholderText}>Adicionar Logo</Text>
              </View>
            )}
            {uploadingImage && (
              <View style={styles.uploadingOverlay}>
                <ActivityIndicator size="large" color="#10b981" />
              </View>
            )}
          </TouchableOpacity>
          <Text style={styles.hint}>Toque para alterar a logo</Text>
        </View>

        {/* Card de Informações Básicas */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Informações Básicas</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Nome da Loja <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={styles.input}
              value={formData.name}
              onChangeText={(text) => setFormData({ ...formData, name: text })}
              placeholder="Ex: Tennis Pro Shop"
              placeholderTextColor="#9ca3af"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              WhatsApp <Text style={styles.required}>*</Text>
            </Text>
            <View style={styles.inputWithIcon}>
              <Ionicons
                name="logo-whatsapp"
                size={20}
                color="#10b981"
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, styles.inputWithPadding]}
                value={formData.whatsapp}
                onChangeText={handleWhatsAppChange}
                placeholder="(11) 99999-9999"
                placeholderTextColor="#9ca3af"
                keyboardType="phone-pad"
                maxLength={15}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Telefone Fixo</Text>
            <View style={styles.inputWithIcon}>
              <Ionicons
                name="call-outline"
                size={20}
                color="#10b981"
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, styles.inputWithPadding]}
                value={formData.telefone}
                onChangeText={(text) =>
                  setFormData({ ...formData, telefone: text })
                }
                placeholder="(11) 3333-3333"
                placeholderTextColor="#9ca3af"
                keyboardType="phone-pad"
              />
            </View>
          </View>
        </View>

        {/* Card de Localização */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Localização</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Estado <Text style={styles.required}>*</Text>
            </Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={formData.estado}
                onValueChange={(value) =>
                  setFormData({ ...formData, estado: value })
                }
                style={styles.picker}
              >
                {ESTADOS_BRASILEIROS.map((estado) => (
                  <Picker.Item
                    key={estado.value}
                    label={estado.label}
                    value={estado.value}
                  />
                ))}
              </Picker>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Cidade <Text style={styles.required}>*</Text>
            </Text>
            <View style={styles.inputWithIcon}>
              <Ionicons
                name="location-outline"
                size={20}
                color="#10b981"
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, styles.inputWithPadding]}
                value={formData.cidade}
                onChangeText={(text) =>
                  setFormData({ ...formData, cidade: text })
                }
                placeholder="Ex: São Paulo"
                placeholderTextColor="#9ca3af"
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Endereço Completo</Text>
            <View style={styles.inputWithIcon}>
              <Ionicons
                name="map-outline"
                size={20}
                color="#10b981"
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, styles.inputWithPadding]}
                value={formData.endereco}
                onChangeText={(text) =>
                  setFormData({ ...formData, endereco: text })
                }
                placeholder="Rua, número, bairro"
                placeholderTextColor="#9ca3af"
              />
            </View>
          </View>
        </View>

        {/* Card de Funcionamento */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Funcionamento</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Horário de Funcionamento</Text>
            <View style={styles.inputWithIcon}>
              <Ionicons
                name="time-outline"
                size={20}
                color="#10b981"
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, styles.inputWithPadding]}
                value={formData.horario_funcionamento}
                onChangeText={(text) =>
                  setFormData({ ...formData, horario_funcionamento: text })
                }
                placeholder="Seg-Sex: 9h-18h, Sáb: 9h-13h"
                placeholderTextColor="#9ca3af"
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Descrição da Loja</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.descricao}
              onChangeText={(text) =>
                setFormData({ ...formData, descricao: text })
              }
              placeholder="Conte sobre sua loja, produtos e serviços..."
              placeholderTextColor="#9ca3af"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Botão Salvar */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={24} color="#fff" />
              <Text style={styles.saveButtonText}>Salvar Alterações</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.bottomSpacing} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9fafb",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f9fafb",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#6b7280",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  imagePickerButton: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: "#10b981",
  },
  placeholderLogo: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#e5e7eb",
    borderStyle: "dashed",
  },
  placeholderText: {
    marginTop: 8,
    fontSize: 12,
    color: "#9ca3af",
  },
  uploadingOverlay: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  hint: {
    fontSize: 12,
    color: "#6b7280",
    textAlign: "center",
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  required: {
    color: "#ef4444",
  },
  input: {
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: "#111827",
  },
  inputWithIcon: {
    position: "relative",
  },
  inputIcon: {
    position: "absolute",
    left: 14,
    top: 14,
    zIndex: 1,
  },
  inputWithPadding: {
    paddingLeft: 44,
  },
  textArea: {
    minHeight: 100,
    paddingTop: 14,
  },
  pickerContainer: {
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    overflow: "hidden",
  },
  picker: {
    height: 50,
  },
  saveButton: {
    backgroundColor: "#6b2fe3",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 24,
    marginTop: 8,
    gap: 8,
  },
  saveButtonDisabled: {
    backgroundColor: "#9ca3af",
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  bottomSpacing: {
    height: 32,
  },
});
