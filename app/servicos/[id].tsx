// app/servicos/[id].tsx
// Página de Detalhes do Serviço - ESTILO NUTRICIONISTA

import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";
import { normalizeImageUrl } from "../../lib/imageUtils";

interface Servico {
  id: string;
  nome: string;
  bio: string | null;
  tipo: string;
  especialidades: string[];
  areas_atuacao: string[];
  cidade: string;
  estado: string;
  whatsapp: string | null;
  foto_url: string | null;
  preco_medio: number | null;

}

export default function ServicoDetalhesScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [servico, setServico] = useState<Servico | null>(null);
  const [planType, setPlanType] = useState<string | null>(null);

  useEffect(() => {
    loadServicoDetalhes();
  }, [id]);

  async function loadServicoDetalhes() {
    try {
      setLoading(true);

      // Buscar dados do servico
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .single();

      if (profileError) throw profileError;

      // Buscar áreas de atuação
      const { data: areasData, error: areasError } = await supabase
        .from("servico_areas_atuacao")
        .select("localizacao")
        .eq("servico_id", id);


      setServico({
        id: profileData.id,
        nome: profileData.name,
        bio: profileData.descricao || profileData.bio,
        tipo: profileData.categoria_servico || profileData.tipo_empresa,
        especialidades: profileData.servico_especialidades || [],
        areas_atuacao: areasData?.map((a) => a.localizacao) || [],
        cidade: profileData.city,
        estado: profileData.state,
        whatsapp: profileData.servico_whatsapp || profileData.whatsapp,
        foto_url: profileData.foto_url,
        preco_medio: profileData.servico_preco_medio ? parseFloat(profileData.servico_preco_medio) : null,
      });
      setPlanType(profileData.plan_type);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os detalhes do servico.");
    } finally {
      setLoading(false);
    }
  }

  function openWhatsApp() {
    if (!servico?.whatsapp) return;
    const cleaned = servico.whatsapp.replace(/\D/g, "");
    const message = `Olá ${servico.nome}! Vi seu perfil no Easy Tennis e gostaria de agendar uma consulta.`;
    const url = `https://wa.me/55${cleaned}?text=${encodeURIComponent(message)}`;
    Linking.openURL(url);
  }

  function handleAgendarAula() {
    if (!servico?.whatsapp) {
      Alert.alert("Atenção", "Serviço não possui WhatsApp cadastrado.");
      return;
    }
    openWhatsApp();
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Carregando..." showBack={true} showNotifications={false} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!servico) {
    return (
      <View style={styles.container}>
        <AppHeader title="Erro" showBack={true} showNotifications={false} />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color="#EF4444" />
          <Text style={styles.errorText}>Profissional não encontrado</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Serviço de Tênis" showBack={true} showNotifications={false} />

      <ScrollView 
        style={styles.scrollView} 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER - Foto + Nome + Rating */}
        <View style={styles.headerSection}>
          {servico.foto_url ? (
            <Image
              source={{ uri: normalizeImageUrl(servico.foto_url) || "" }}
              style={styles.profilePhoto}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.profilePhoto, styles.photoPlaceholder]}>
              <Ionicons name="person" size={50} color="#9CA3AF" />
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.servicoName}>{servico.nome}</Text>
            {planType === 'premium' && (
              <View style={styles.premiumBadgeHeader}>
                <Ionicons name="star" size={14} color="#FFD700" />
                <Text style={styles.premiumBadgeHeaderText}>Premium</Text>
              </View>
            )}
          </View>

          {/* Rating */}
          <View style={styles.ratingRow}>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Ionicons key={star} name="star" size={18} color="#FFA500" />
              ))}
            </View>
            <Text style={styles.ratingText}>Novo</Text>
          </View>
        </View>

        {/* SOBRE O PROFISSIONAL */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sobre o Profissional</Text>
          <View style={styles.card}>
            <Text style={styles.bioText}>
              {servico.bio || "Experiente com adultos e diversos níveis!"}
            </Text>
          </View>
        </View>

        {/* ESPECIALIDADES */}
        {servico.especialidades.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Especialidades</Text>
            <View style={styles.card}>
              {servico.especialidades.map((esp, index) => (
                <View key={index} style={styles.especialidadeRow}>
                  <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                  <Text style={styles.especialidadeText}>{esp}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ÁREAS DE ATUAÇÃO */}
        {servico.areas_atuacao.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Áreas de Atuação</Text>
            <View style={styles.card}>
              {servico.areas_atuacao.map((area, index) => (
                <View key={index} style={styles.areaRow}>
                  <Ionicons name="location" size={20} color="#6D4AFF" />
                  <Text style={styles.areaText}>{area}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* LOCALIZAÇÃO E CONTATO */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Localização e Contato</Text>
          <View style={styles.card}>
            <View style={styles.infoRow}>
              <Ionicons name="location" size={24} color="#6D4AFF" />
              <Text style={styles.infoText}>
                {servico.cidade} - {servico.estado}
              </Text>
            </View>

            {/* WhatsApp - Apenas Premium */}
            {planType === 'premium' && servico.whatsapp && (
              <View style={styles.infoRow}>
                <Ionicons name="logo-whatsapp" size={24} color="#6D4AFF" />
                <Text style={styles.infoText}>{servico.whatsapp}</Text>
              </View>
            )}

            {planType !== 'premium' && (
              <View style={styles.premiumBanner}>
                <Ionicons name="lock-closed" size={16} color="#FFD700" />
                <Text style={styles.premiumText}>
                  Contato disponível no plano Premium
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* DIFERENCIAIS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Diferenciais</Text>
          <View style={styles.card}>
            {servico.preco_medio && (
              <View style={styles.diferencialRow}>
                <View style={styles.checkCircle}>
                  <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.diferencialText}>
                  Consultas a partir de R$ {servico.preco_medio.toFixed(0)}
                </Text>
              </View>
            )}

            <View style={styles.diferencialRow}>
              <View style={styles.checkCircle}>
                <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              </View>
              <Text style={styles.diferencialText}>
                Horários flexíveis e atendimento personalizado
              </Text>
            </View>


          </View>
        </View>

        {/* Espaço para o botão fixo */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* BOTÃO FIXO - AGENDAR AULA */}
      <View style={styles.bottomButton}>
        <TouchableOpacity 
          style={styles.agendarButton}
          onPress={handleAgendarAula}
          activeOpacity={0.8}
        >
          <Ionicons name="calendar" size={24} color="#FFFFFF" />
          <Text style={styles.agendarButtonText}>Falar com Profissional</Text>
        </TouchableOpacity>
      </View>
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
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: "#6B7280",
    marginTop: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },

  // HEADER
  headerSection: {
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    paddingVertical: 30,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  profilePhoto: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 16,
  },
  photoPlaceholder: {
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  servicoName: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  especialidadesHeader: {
    alignItems: "center",
    marginBottom: 12,
  },
  especialidadesLabel: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 4,
  },
  especialidadesText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stars: {
    flexDirection: "row",
    gap: 2,
  },
  ratingText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },

  // SEÇÕES
  section: {
    marginTop: 20,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  bioText: {
    fontSize: 15,
    lineHeight: 22,
    color: "#4B5563",
  },

  // ESPECIALIDADES
  especialidadeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  especialidadeText: {
    fontSize: 15,
    color: "#4B5563",
    flex: 1,
  },

  // ÁREAS DE ATUAÇÃO
  areaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  areaText: {
    fontSize: 15,
    color: "#4B5563",
    flex: 1,
  },

  // LOCALIZAÇÃO E CONTATO
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  infoText: {
    fontSize: 15,
    color: "#4B5563",
    flex: 1,
  },

  // DIFERENCIAIS
  diferencialRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#10B981",
    justifyContent: "center",
    alignItems: "center",
  },
  diferencialText: {
    fontSize: 15,
    color: "#4B5563",
    flex: 1,
    lineHeight: 22,
  },

  // BOTÃO FIXO
  bottomButton: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  agendarButton: {
    backgroundColor: "#6D4AFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    shadowColor: "#6D4AFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  agendarButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  premiumBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF9E6",
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  premiumText: {
    fontSize: 13,
    color: "#B8860B",
    flex: 1,
  },
  premiumBadgeHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  premiumBadgeHeaderText: {
    color: "#FFD700",
    fontSize: 11,
    fontWeight: "bold",
  },
});
