// app/empresa/academia/perfil.tsx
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
import { uploadImage } from "../../../lib/uploadImage";
import { geocodeAddress } from "../../../lib/geocoding";

export default function PerfilAcademiaScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState("");

  // Campos do perfil
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [endereco, setEndereco] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [telefone, setTelefone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [horarioFuncionamento, setHorarioFuncionamento] = useState("");
  const [instagram, setInstagram] = useState("");
  const [facebook, setFacebook] = useState("");
  const [siteUrl, setSiteUrl] = useState("");
  const [chavePix, setChavePix] = useState("");
  const [geocodificando, setGeocodificando] = useState(false);
  
  // Fotos
  const [fotoPrincipal, setFotoPrincipal] = useState("");
  const [fotosGaleria, setFotosGaleria] = useState<string[]>([]);
  const [uploadingFoto, setUploadingFoto] = useState(false);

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
        setDescricao(data.descricao || "");
        setEndereco(data.endereco || "");
        setCidade(data.city || "");
        setEstado(data.state || "");
        setLatitude(data.latitude || null);
        setLongitude(data.longitude || null);
        setTelefone(data.telefone || "");
        setWhatsapp(data.whatsapp || "");
        setHorarioFuncionamento(data.horario_funcionamento || "");
        setInstagram(data.instagram || "");
        setFacebook(data.facebook || "");
        setSiteUrl(data.site_url || "");
        setChavePix(data.chave_pix || "");
        setFotoPrincipal(data.foto_url || "");
        setFotosGaleria(data.fotos_galeria || []);
      }
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar o perfil");
    } finally {
      setLoading(false);
    }
  }

  async function salvarPerfil() {
    if (!nome.trim()) {
      Alert.alert("Atenção", "Nome da academia é obrigatório");
      return;
    }

    try {
      setSaving(true);

      // Converter paths para URLs públicas
      const fotoPrincipalUrl = fotoPrincipal.startsWith('http') 
        ? fotoPrincipal 
        : supabase.storage.from('fotos').getPublicUrl(fotoPrincipal).data.publicUrl;

      const fotosGaleriaUrls = fotosGaleria.map(foto => 
        foto.startsWith('http') 
          ? foto 
          : supabase.storage.from('fotos').getPublicUrl(foto).data.publicUrl
      );

      const updates = {
        name: nome.trim(),
        descricao: descricao.trim(),
        endereco: endereco.trim(),
        city: cidade.trim(),
        state: estado.trim(),
        latitude: latitude,
        longitude: longitude,
        telefone: telefone.trim(),
        whatsapp: whatsapp.trim(),
        horario_funcionamento: horarioFuncionamento.trim(),
        instagram: instagram.trim(),
        facebook: facebook.trim(),
        site_url: siteUrl.trim(),
        chave_pix: chavePix.trim() || null,
        foto_url: fotoPrincipalUrl,
        fotos_galeria: fotosGaleriaUrls,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", userId);

      if (error) throw error;

      Alert.alert("Sucesso", "Perfil atualizado com sucesso!");
      router.back();
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível salvar o perfil");
    } finally {
      setSaving(false);
    }
  }

  async function selecionarFotoPrincipal() {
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
        setUploadingFoto(true);
        const path = await uploadImage(result.assets[0].uri, "fotos", "academias");
        if (path) {
          const publicUrl = supabase.storage.from('fotos').getPublicUrl(path).data.publicUrl;
          setFotoPrincipal(publicUrl);
        }
        setUploadingFoto(false);
        Alert.alert("Sucesso", "Foto principal atualizada!");
      }
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível selecionar a foto");
      setUploadingFoto(false);
    }
  }

  async function adicionarFotoGaleria() {
    try {
      // Verificar plano
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('plan_type')
        .eq('id', user.id)
        .single();

      const isPremium = profile?.plan_type === 'premium';
      const maxFotos = isPremium ? 10 : 1;

      if (fotosGaleria.length >= maxFotos) {
        Alert.alert(
          "Limite Atingido",
          isPremium
            ? "Você pode ter no máximo 10 fotos na galeria"
            : "Plano Free permite apenas 1 foto. Assine Premium para até 10 fotos!"
        );
        return;
      }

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
        allowsMultipleSelection: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets.length > 0) {
        setUploadingFoto(true);
        
        const novasUrls: string[] = [];
        for (const asset of result.assets) {
          const path = await uploadImage(asset.uri, "fotos", "academias");
          if (path) {
            const publicUrl = supabase.storage.from('fotos').getPublicUrl(path).data.publicUrl;
            novasUrls.push(publicUrl);
          }
        }

        setFotosGaleria([...fotosGaleria, ...novasUrls]);
        setUploadingFoto(false);
        Alert.alert("Sucesso", `${novasUrls.length} foto(s) adicionada(s)!`);
      }
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível adicionar as fotos");
      setUploadingFoto(false);
    }
  }

  function removerFotoGaleria(index: number) {
    Alert.alert(
      "Remover Foto",
      "Deseja remover esta foto da galeria?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Remover",
          style: "destructive",
          onPress: () => {
            const novaGaleria = fotosGaleria.filter((_, i) => i !== index);
            setFotosGaleria(novaGaleria);
          },
        },
      ]
    );
  }

  async function geocodificarEndereco() {
    if (!endereco.trim() || !cidade.trim() || !estado.trim()) {
      Alert.alert("Atenção", "Preencha endereço, cidade e estado antes de geocodificar");
      return;
    }

    try {
      setGeocodificando(true);
      const resultado = await geocodeAddress(endereco, cidade, estado);
      
      if (resultado) {
        setLatitude(resultado.latitude);
        setLongitude(resultado.longitude);
        Alert.alert(
          "Sucesso",
          `Coordenadas encontradas!\nLatitude: ${resultado.latitude.toFixed(6)}\nLongitude: ${resultado.longitude.toFixed(6)}`
        );
      } else {
        Alert.alert("Erro", "Não foi possível encontrar as coordenadas para este endereço");
      }
    } catch (error: any) {
      Alert.alert("Erro", "Erro ao geocodificar endereço");
    } finally {
      setGeocodificando(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Editar Perfil" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Editar Perfil"
        subtitle="Configure as informações da academia"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Foto Principal */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Foto Principal</Text>
          <TouchableOpacity
            style={styles.fotoContainer}
            onPress={selecionarFotoPrincipal}
            disabled={uploadingFoto}
          >
            {fotoPrincipal ? (
              <Image source={{ uri: fotoPrincipal }} style={styles.fotoPrincipal} />
            ) : (
              <View style={styles.fotoPlaceholder}>
                <Ionicons name="camera" size={48} color="#9CA3AF" />
                <Text style={styles.fotoPlaceholderText}>Adicionar Foto Principal</Text>
              </View>
            )}
            {uploadingFoto && (
              <View style={styles.uploadingOverlay}>
                <ActivityIndicator size="large" color="#FFF" />
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Galeria de Fotos */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Galeria de Fotos</Text>
            <TouchableOpacity
              style={styles.addButton}
              onPress={adicionarFotoGaleria}
              disabled={uploadingFoto}
            >
              <Ionicons name="add-circle" size={24} color="#6D4AFF" />
              <Text style={styles.addButtonText}>Adicionar</Text>
            </TouchableOpacity>
          </View>

          {fotosGaleria.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.galeriaContainer}>
                {fotosGaleria.map((foto, index) => (
                  <View key={index} style={styles.galeriaItem}>
                    <Image source={{ uri: foto }} style={styles.galeriaFoto} />
                    <TouchableOpacity
                      style={styles.removerButton}
                      onPress={() => removerFotoGaleria(index)}
                    >
                      <Ionicons name="close-circle" size={24} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </ScrollView>
          ) : (
            <Text style={styles.emptyText}>
              Nenhuma foto na galeria. Adicione fotos para aparecerem no carrossel!
            </Text>
          )}
        </View>

        {/* Informações Básicas */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informações Básicas</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nome da Academia *</Text>
            <TextInput
              style={styles.input}
              placeholder="Nome da academia"
              value={nome}
              onChangeText={setNome}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Descrição</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Conte sobre sua academia..."
              value={descricao}
              onChangeText={setDescricao}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Contato */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contato</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Endereço</Text>
            <TextInput
              style={styles.input}
              placeholder="Rua, número, bairro"
              value={endereco}
              onChangeText={setEndereco}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Cidade</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Rio de Janeiro"
              value={cidade}
              onChangeText={setCidade}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Estado</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: RJ"
              value={estado}
              onChangeText={setEstado}
              maxLength={2}
            />
          </View>

          <TouchableOpacity
            style={[styles.botaoGeocod, geocodificando && styles.botaoGeocodDisabled]}
            onPress={geocodificarEndereco}
            disabled={geocodificando}
          >
            {geocodificando ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="location" size={18} color="#FFF" />
                <Text style={styles.botaoGeocodText}>Geocodificar Endereco</Text>
              </>
            )}
          </TouchableOpacity>

          {latitude && longitude && (
            <View style={styles.coordenadas}>
              <Text style={styles.coordenadasText}>
                Lat: {latitude.toFixed(6)} | Lon: {longitude.toFixed(6)}
              </Text>
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Telefone</Text>
            <TextInput
              style={styles.input}
              placeholder="(00) 0000-0000"
              value={telefone}
              onChangeText={setTelefone}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>WhatsApp</Text>
            <TextInput
              style={styles.input}
              placeholder="(00) 00000-0000"
              value={whatsapp}
              onChangeText={setWhatsapp}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Horário de Funcionamento</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Seg-Sex: 6h-22h, Sáb: 8h-18h"
              value={horarioFuncionamento}
              onChangeText={setHorarioFuncionamento}
            />
          </View>
        </View>

        {/* Redes Sociais */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Redes Sociais e Site</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Instagram</Text>
            <TextInput
              style={styles.input}
              placeholder="@usuario ou URL completa"
              value={instagram}
              onChangeText={setInstagram}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Facebook</Text>
            <TextInput
              style={styles.input}
              placeholder="URL do Facebook"
              value={facebook}
              onChangeText={setFacebook}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Site</Text>
            <TextInput
              style={styles.input}
              placeholder="https://seusite.com.br"
              value={siteUrl}
              onChangeText={setSiteUrl}
              keyboardType="url"
            />
          </View>
        </View>

        {/* Pagamentos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pagamentos</Text>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Cadastre sua chave PIX</Text>
            <TextInput
              style={styles.input}
              placeholder="CPF, Email, Telefone ou Chave Aleatória"
              value={chavePix}
              onChangeText={setChavePix}
              autoCapitalize="none"
              maxLength={150}
            />
          </View>
        </View>

        {/* Botão Salvar */}
        <TouchableOpacity
          style={[styles.botaoSalvar, saving && styles.botaoSalvarDisabled]}
          onPress={salvarPerfil}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={20} color="#FFF" />
              <Text style={styles.botaoSalvarText}>Salvar Perfil</Text>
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
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  fotoContainer: {
    width: "100%",
    height: 200,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F3F4F6",
  },
  fotoPrincipal: {
    width: "100%",
    height: "100%",
  },
  fotoPlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  fotoPlaceholderText: {
    fontSize: 14,
    color: "#6B7280",
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  galeriaContainer: {
    flexDirection: "row",
    gap: 12,
  },
  galeriaItem: {
    position: "relative",
  },
  galeriaFoto: {
    width: 150,
    height: 150,
    borderRadius: 8,
  },
  removerButton: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "#FFF",
    borderRadius: 12,
  },
  emptyText: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
    paddingVertical: 20,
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
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: "#111827",
  },
  textArea: {
    minHeight: 100,
    paddingTop: 12,
  },
  botaoSalvar: {
    backgroundColor: "#6D4AFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 8,
    marginTop: 8,
  },
  botaoSalvarDisabled: {
    opacity: 0.6,
  },
  botaoSalvarText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  botaoGeocod: {
    backgroundColor: "#10B981",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
    marginBottom: 8,
  },
  botaoGeocodDisabled: {
    opacity: 0.6,
  },
  botaoGeocodText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  coordenadas: {
    backgroundColor: "#ECFDF5",
    borderLeftWidth: 4,
    borderLeftColor: "#10B981",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginBottom: 12,
  },
  coordenadasText: {
    fontSize: 12,
    color: "#047857",
    fontWeight: "600",
  },
});
