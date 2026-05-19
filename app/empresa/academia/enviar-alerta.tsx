// app/empresa/academia/enviar-alerta.tsx
// ✅ CORRIGIDO: Bug #1 (contador de alertas) e Bug #4 (notificações duplicadas)
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActionSheetIOS,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Calendar, LocaleConfig } from "react-native-calendars";

// Configurar calendário em português
LocaleConfig.locales['pt-br'] = {
  monthNames: ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'],
  monthNamesShort: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
  dayNames: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
  dayNamesShort: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  today: 'Hoje'
};
LocaleConfig.defaultLocale = 'pt-br';
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";
import { sendNotification } from "../../../lib/notifications";

export default function EnviarAlertaScreen() {
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [desconto, setDesconto] = useState("");
  const [validade, setValidade] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [imagem, setImagem] = useState<string | null>(null);
  const [raioKm, setRaioKm] = useState(10);
  const [localizacao, setLocalizacao] = useState<{latitude: number, longitude: number} | null>(null);
  const [loading, setLoading] = useState(false);
  const [tipoAlerta, setTipoAlerta] = useState<"reserva" | "promocao">("reserva");

  useEffect(() => {
    obterLocalizacao();
  }, []);

  async function obterLocalizacao() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permissão Negada", "Precisamos da sua localização para enviar alertas apenas para usuários próximos.");
        return;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocalizacao({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    } catch (error) {
      Alert.alert("Erro", "Não foi possível obter sua localização. Verifique se o GPS está ativado.");
    }
  }

  function formatarData(data: Date): string {
    const dataCorrigida = new Date(data.getTime() + 24 * 60 * 60 * 1000);
    const dia = String(dataCorrigida.getDate()).padStart(2, "0");
    const mes = String(dataCorrigida.getMonth() + 1).padStart(2, "0");
    const ano = dataCorrigida.getFullYear();
    return `${dia}/${mes}/${ano}`;
  }

  function onDateChange(event: any, selectedDate?: Date) {
    setShowDatePicker(Platform.OS === "ios");
    if (selectedDate) {
      setValidade(selectedDate);
    }
  }

  async function escolherImagem() {
    try {
      if (Platform.OS === "ios") {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            options: ["Cancelar", "Tirar Foto", "Escolher da Galeria"],
            cancelButtonIndex: 0,
          },
          async (buttonIndex) => {
            if (buttonIndex === 1) {
              abrirCamera();
            } else if (buttonIndex === 2) {
              abrirGaleria();
            }
          }
        );
      } else {
        Alert.alert("Escolher Imagem", "De onde você quer escolher a imagem?", [
          { text: "Cancelar", style: "cancel" },
          { text: "Câmera", onPress: abrirCamera },
          { text: "Galeria", onPress: abrirGaleria },
        ]);
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível acessar as opções de imagem");
    }
  }

  async function abrirCamera() {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permissão Negada', 'Você precisa permitir acesso à câmera nas configurações do dispositivo.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        setImagem(result.assets[0].uri);
      }
    } catch (error) {
      console.error("Erro ao abrir câmera:", error);
      Alert.alert("Erro", "Não foi possível abrir a câmera.");
    }
  }

  async function abrirGaleria() {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permissão Negada', 'Você precisa permitir acesso à galeria nas configurações do dispositivo.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        setImagem(result.assets[0].uri);
      }
    } catch (error) {
      console.error("Erro ao abrir galeria:", error);
      Alert.alert("Erro", "Não foi possível abrir a galeria.");
    }
  }

  async function uploadImagem(uri: string): Promise<string | null> {
    try {
      const response = await fetch(uri);
      const arrayBuffer = await response.arrayBuffer();
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(7);
      const fileName = `alerta_${timestamp}_${randomStr}.jpg`;
      const { data, error } = await supabase.storage
        .from("alertas")
        .upload(fileName, arrayBuffer, {
          contentType: "image/jpeg",
          cacheControl: "3600",
          upsert: false,
        });
      if (error) throw error;
      const { data: urlData } = supabase.storage.from("alertas").getPublicUrl(fileName);
      return urlData.publicUrl;
    } catch (error) {
      throw error;
    }
  }

  async function handleEnviarAlerta() {
    if (!titulo.trim()) {
      Alert.alert("Erro", "Digite um título para o alerta");
      return;
    }
    if (!descricao.trim()) {
      Alert.alert("Erro", "Digite uma descrição para o alerta");
      return;
    }
    if (tipoAlerta === "promocao" && !preco.trim() && !desconto.trim()) {
      Alert.alert("Erro", "Informe o preço OU o desconto da promoção");
      return;
    }
    if (desconto.trim()) {
      const descontoNum = Number(desconto);
      if (isNaN(descontoNum) || descontoNum < 1 || descontoNum > 100) {
        Alert.alert("Erro", "O desconto deve ser entre 1% e 100%");
        return;
      }
    }
    if (!localizacao) {
      Alert.alert("Erro", "Não foi possível obter sua localização. Tente novamente ou ative o GPS.");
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

      const { data: profile } = await supabase.from("profiles").select("tipo_conta, convites_enviados").eq("id", user.id).single();
      if (profile?.tipo_conta !== "empresa") {
        Alert.alert("Erro", "Apenas academias podem enviar alertas");
        setLoading(false);
        return;
      }

      let imagemUrl = null;
      if (imagem) {
        try {
          imagemUrl = await uploadImagem(imagem);
        } catch (error) {
          Alert.alert("Erro", "Não foi possível fazer upload da imagem. Tente novamente.");
          setLoading(false);
          return;
        }
      }

      let dataValidade = null;
      if (validade) {
        const ano = validade.getFullYear();
        const mes = String(validade.getMonth() + 1).padStart(2, "0");
        const dia = String(validade.getDate()).padStart(2, "0");
        dataValidade = `${ano}-${mes}-${dia}`;
      }

      const { error } = await supabase.from("promocoes").insert({
        empresa_id: user.id,
        tipo_empresa: "academia",
        tipo_conteudo: tipoAlerta,
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        preco: preco.trim() || null,
        desconto: desconto.trim() ? Number(desconto) : null,
        imagem_url: imagemUrl,
        data_validade: dataValidade,
        raio_km: raioKm,
        latitude: localizacao.latitude,
        longitude: localizacao.longitude,
        ativa: true,
        mes_envio: new Date().toISOString().split("T")[0],
      });

      if (error) {
        Alert.alert("Erro", "Não foi possível enviar o alerta");
        setLoading(false);
        return;
      }

      // ✅ BUG #1 CORRIGIDO: Incrementar contador de alertas enviados
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          convites_enviados: (profile?.convites_enviados || 0) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (updateError) {
        console.error("Erro ao atualizar contador:", updateError);
      }

      const { data: academiaData } = await supabase.from("profiles").select("name").eq("id", user.id).single();
      const nomeAcademia = academiaData?.name || "Uma academia";

      const { data: jogadoresProximos } = await supabase.rpc("buscar_jogadores_proximos", {
        lat: localizacao.latitude,
        lng: localizacao.longitude,
        raio_km: raioKm,
      });

      if (jogadoresProximos && jogadoresProximos.length > 0) {
        const mensagemPush = tipoAlerta === "promocao"
          ? (desconto
              ? `🔥 ${desconto}% OFF em ${nomeAcademia}! ${descricao}`
              : `💰 ${preco} em ${nomeAcademia}! ${descricao}`)
          : `📢 ${nomeAcademia}: ${descricao}`;

        // ✅ BUG #4 CORRIGIDO: Remover INSERT manual em notificacoes
        // Apenas usar sendNotification que já salva no banco
        // Isso evita duplicação de notificações push
        
        // Dispara push real para cada jogador (sendNotification já salva no banco)
        for (const jogador of jogadoresProximos) {
          await sendNotification(
            jogador.id,
            `🎁 ${titulo}`,
            mensagemPush,
            tipoAlerta === 'promocao' ? 'promocoes_descontos' : 'reservas_novas',
            { type: tipoAlerta, academia_nome: nomeAcademia }
          );
        }
      }

      Alert.alert("Sucesso! 🎉", `Alerta enviado para ${jogadoresProximos?.length || 0} usuários em um raio de ${raioKm}km!`, [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error) {
      Alert.alert("Erro", "Ocorreu um erro ao enviar o alerta");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Enviar Alerta/Promoção" showBack={true} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false} scrollEventThrottle={16}>
          {/* Tipo de Alerta */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="megaphone" size={20} color="#6D4AFF" />
              <Text style={styles.sectionTitle}>Tipo de Alerta</Text>
            </View>
            <View style={styles.tipoContainer}>
              <TouchableOpacity
                style={[styles.tipoBtn, tipoAlerta === "reserva" && styles.tipoBtnActive]}
                onPress={() => setTipoAlerta("reserva")}
              >
                <Text style={[styles.tipoBtnText, tipoAlerta === "reserva" && styles.tipoBtnTextActive]}>
                  Reserva de Quadra
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tipoBtn, tipoAlerta === "promocao" && styles.tipoBtnActive]}
                onPress={() => setTipoAlerta("promocao")}
              >
                <Text style={[styles.tipoBtnText, tipoAlerta === "promocao" && styles.tipoBtnTextActive]}>
                  Promoção de Aula
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Seção de Título */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="text" size={20} color="#6D4AFF" />
              <Text style={styles.sectionTitle}>Informações Básicas</Text>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Título do alerta"
              placeholderTextColor="#9CA3AF"
              value={titulo}
              onChangeText={setTitulo}
              maxLength={50}
            />
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Descreva os detalhes..."
              placeholderTextColor="#9CA3AF"
              value={descricao}
              onChangeText={setDescricao}
              multiline
              maxLength={200}
            />
          </View>

          {/* Seção de Preço (apenas para promoção) */}
          {tipoAlerta === "promocao" && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Ionicons name="pricetag" size={20} color="#6D4AFF" />
                <Text style={styles.sectionTitle}>Preço e Desconto</Text>
              </View>
              <View style={styles.row}>
                <TextInput
                  style={[styles.input, { flex: 1, marginRight: 8 }]}
                  placeholder="Preço"
                  placeholderTextColor="#9CA3AF"
                  value={preco}
                  onChangeText={setPreco}
                  keyboardType="decimal-pad"
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Desconto %"
                  placeholderTextColor="#9CA3AF"
                  value={desconto}
                  onChangeText={setDesconto}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          )}

          {/* Seção de Imagem */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="image" size={20} color="#6D4AFF" />
              <Text style={styles.sectionTitle}>Imagem do Alerta</Text>
            </View>
            {imagem ? (
              <View style={styles.imageContainer}>
                <Image source={{ uri: imagem }} style={styles.imagePreview} />
                <TouchableOpacity style={styles.removeButton} onPress={() => setImagem(null)}>
                  <Ionicons name="close-circle" size={28} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.imagePicker} onPress={escolherImagem}>
                <Ionicons name="cloud-upload-outline" size={40} color="#6D4AFF" />
                <Text style={styles.imagePickerText}>Toque para adicionar imagem</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Seção de Raio */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="location" size={20} color="#6D4AFF" />
              <Text style={styles.sectionTitle}>Raio de Cobertura</Text>
            </View>
            <View style={styles.raioContainer}>
              {[5, 10, 25, 50].map((raio) => (
                <TouchableOpacity
                  key={raio}
                  style={[styles.raioButton, raioKm === raio && styles.raioButtonActive]}
                  onPress={() => setRaioKm(raio)}
                >
                  <Text style={[styles.raioText, raioKm === raio && styles.raioTextActive]}>{raio}km</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Seção de Data */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="calendar" size={20} color="#6D4AFF" />
              <Text style={styles.sectionTitle}>Validade (Opcional)</Text>
            </View>
            <TouchableOpacity style={styles.dateButton} onPress={() => setShowDatePicker(true)}>
              <Ionicons name="calendar-outline" size={18} color="#6D4AFF" />
              <Text style={styles.dateButtonText}>{validade ? formatarData(validade) : "Selecionar data"}</Text>
            </TouchableOpacity>

            <Modal visible={showDatePicker} transparent={true} animationType="slide" onRequestClose={() => setShowDatePicker(false)}>
              <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>Selecionar Data</Text>
                    <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                      <Ionicons name="close" size={28} color="#6B7280" />
                    </TouchableOpacity>
                  </View>
                  <Calendar
                    onDayPress={(day) => {
                      setValidade(new Date(day.dateString));
                      setShowDatePicker(false);
                    }}
                    markedDates={validade ? { [validade.toISOString().split('T')[0]]: { selected: true, selectedColor: '#6D4AFF' } } : {}}
                    minDate={new Date().toISOString().split('T')[0]}
                    theme={{
                      selectedDayBackgroundColor: '#6D4AFF',
                      selectedDayTextColor: '#FFF',
                      todayTextColor: '#6D4AFF',
                      arrowColor: '#6D4AFF',
                      monthTextColor: '#1F2937',
                      textMonthFontWeight: 'bold',
                      textDayFontSize: 16,
                      textMonthFontSize: 18,
                    }}
                  />
                  <TouchableOpacity style={styles.modalButton} onPress={() => setShowDatePicker(false)}>
                    <Text style={styles.modalButtonText}>Fechar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
          </View>

          {/* Botão com espaço extra */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleEnviarAlerta}
              disabled={loading}
            >
              <Ionicons name="megaphone" size={20} color="#FFF" />
              <Text style={styles.submitButtonText}>{loading ? "Enviando..." : "Enviar Alerta"}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  scrollContent: {
    padding: 16,
  },
  section: {
    marginBottom: 24,
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginLeft: 10,
  },

  tipoContainer: {
    flexDirection: "row",
    gap: 12,
  },
  tipoBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFF",
    alignItems: "center",
  },
  tipoBtnActive: {
    borderColor: "#6D4AFF",
    backgroundColor: "#EEF2FF",
  },
  tipoBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  tipoBtnTextActive: {
    color: "#6D4AFF",
  },

  input: {
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 13,
    fontSize: 14,
    color: "#1F2937",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 10,
  },
  textArea: {
    height: 90,
    textAlignVertical: "top",
    marginBottom: 0,
  },
  row: {
    flexDirection: "row",
  },
  imagePicker: {
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
    paddingVertical: 32,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  imagePickerText: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 10,
    textAlign: "center",
  },
  imageContainer: {
    position: "relative",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F3F4F6",
  },
  imagePreview: {
    width: "100%",
    height: 280,
    resizeMode: "contain",
    backgroundColor: "#F3F4F6",
  },
  removeButton: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "#FFF",
    borderRadius: 14,
  },
  raioContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  raioButton: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  raioButtonActive: {
    backgroundColor: "#EEF2FF",
    borderColor: "#6D4AFF",
  },
  raioText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  raioTextActive: {
    color: "#6D4AFF",
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 10,
  },
  dateButtonText: {
    fontSize: 14,
    color: "#1F2937",
    fontWeight: "500",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderRadius: 20,
    width: "100%",
    maxWidth: 400,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalButton: {
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    marginTop: 20,
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  buttonContainer: {
    paddingHorizontal: 0,
    paddingBottom: 40,
  },
  submitButton: {
    flexDirection: "row",
    backgroundColor: "#6D4AFF",
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: "#6D4AFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  submitButtonDisabled: {
    backgroundColor: "#9CA3AF",
    shadowOpacity: 0,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
});
