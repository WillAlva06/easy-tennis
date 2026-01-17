// app/empresa/aparecer-mapa.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";

export default function AparecerMapaScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [visivelMapa, setVisivelMapa] = useState(false);
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/empresa/login");
        return;
      }

      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileData) {
        setProfile(profileData);
        setVisivelMapa(profileData.visivel_mapa || false);
      }
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar o perfil");
    } finally {
      setLoading(false);
    }
  }

  async function handleToggle(value: boolean) {
    // Verificar se tem endereço
    if (value && !profile?.endereco) {
      Alert.alert(
        "Endereço necessário",
        "Você precisa cadastrar um endereço no seu perfil antes de aparecer no mapa.",
        [
          {
            text: "Cadastrar agora",
            onPress: () => router.push("/empresa/editar-perfil"),
          },
          { text: "Cancelar", style: "cancel" },
        ]
      );
      return;
    }

    setSaving(true);
    setVisivelMapa(value);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { error } = await supabase
        .from("profiles")
        .update({
          visivel_mapa: value,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (error) throw error;

      Alert.alert(
        value ? "Visível no mapa! 🗺️" : "Removido do mapa",
        value
          ? "Agora você aparece no mapa para os jogadores próximos!"
          : "Você não aparece mais no mapa"
      );
    } catch (error) {
      Alert.alert("Erro", "Não foi possível atualizar a configuração");
      setVisivelMapa(!value); // Reverter
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Aparecer no Mapa" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  const tipoEmpresa = profile?.tipo_empresa || "empresa";

  return (
    <View style={styles.container}>
      <AppHeader title="Aparecer no Mapa" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Info Card */}
        <View style={styles.infoCard}>
          <Ionicons name="map-outline" size={48} color="#6D4AFF" />
          <Text style={styles.infoTitle}>Seja encontrado por jogadores!</Text>
          <Text style={styles.infoText}>
            Ative esta opção para aparecer no mapa do app e ser encontrado por
            jogadores de tênis próximos a você.
          </Text>
        </View>

        {/* Toggle Card */}
        <View style={styles.toggleCard}>
          <View style={styles.toggleLeft}>
            <Ionicons
              name={visivelMapa ? "location" : "location-outline"}
              size={32}
              color={visivelMapa ? "#10B981" : "#9CA3AF"}
            />
            <View style={styles.toggleContent}>
              <Text style={styles.toggleTitle}>Visível no Mapa</Text>
              <Text style={styles.toggleSubtitle}>
                {visivelMapa
                  ? "Você está aparecendo no mapa"
                  : "Você não está aparecendo no mapa"}
              </Text>
            </View>
          </View>
          <Switch
            value={visivelMapa}
            onValueChange={handleToggle}
            disabled={saving}
            trackColor={{ false: "#D1D5DB", true: "#10B981" }}
            thumbColor="#FFF"
          />
        </View>

        {/* Benefícios */}
        <View style={styles.benefitsCard}>
          <Text style={styles.benefitsTitle}>✨ Benefícios:</Text>
          <View style={styles.benefitsList}>
            <View style={styles.benefitItem}>
              <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              <Text style={styles.benefitText}>
                Apareça para jogadores próximos
              </Text>
            </View>
            <View style={styles.benefitItem}>
              <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              <Text style={styles.benefitText}>
                Receba mais clientes e visitas
              </Text>
            </View>
            <View style={styles.benefitItem}>
              <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              <Text style={styles.benefitText}>
                Mostre sua localização e contato
              </Text>
            </View>
            {tipoEmpresa === "loja" && (
              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                <Text style={styles.benefitText}>
                  Envie promoções para jogadores próximos
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Informações */}
        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color="#6B7280" />
          <Text style={styles.infoBoxText}>
            {profile?.endereco
              ? `Seu endereço cadastrado: ${profile.endereco}`
              : "Você ainda não cadastrou um endereço. Cadastre no seu perfil para aparecer no mapa."}
          </Text>
        </View>

        {/* Status Card */}
        {visivelMapa && (
          <View style={styles.statusCard}>
            <View style={styles.statusHeader}>
              <Ionicons name="eye" size={24} color="#10B981" />
              <Text style={styles.statusTitle}>Você está visível! 👀</Text>
            </View>
            <Text style={styles.statusText}>
              Jogadores podem ver você no mapa quando estiverem próximos da sua
              localização.
            </Text>
          </View>
        )}
      </ScrollView>    </View>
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
  scrollContent: {
    padding: 20,
  },
  infoCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 24,
    alignItems: "center",
    marginBottom: 24,
    borderWidth: 2,
    borderColor: "#6D4AFF",
  },
  infoTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  infoText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
  toggleCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  toggleContent: {
    marginLeft: 16,
    flex: 1,
  },
  toggleTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  toggleSubtitle: {
    fontSize: 14,
    color: "#9CA3AF",
  },
  benefitsCard: {
    backgroundColor: "#F0FDF4",
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#86EFAC",
  },
  benefitsTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  benefitsList: {
    gap: 12,
  },
  benefitItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  benefitText: {
    fontSize: 14,
    color: "#6B7280",
    flex: 1,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    padding: 16,
    marginBottom: 24,
    gap: 12,
  },
  infoBoxText: {
    flex: 1,
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
  },
  statusCard: {
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
    padding: 20,
    borderWidth: 2,
    borderColor: "#10B981",
  },
  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  statusText: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
});
