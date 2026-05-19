// app/professores/[id].tsx
// Página de Detalhes do Professor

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

interface Professor {
  id: string;
  nome: string;
  bio: string | null;
  categorias: string[];
  especialidades: string[];
  areas_atuacao: string[];
  cidade: string;
  estado: string;
  whatsapp: string | null;
  foto_url: string | null;
  preco_hora: number | null;
  cbt: string | null;
}

export default function ProfessorDetalhesScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [professor, setProfessor] = useState<Professor | null>(null);
  const [planType, setPlanType] = useState<string | null>(null);

  useEffect(() => {
    loadProfessorDetalhes();
  }, [id]);

  async function loadProfessorDetalhes() {
    try {
      setLoading(true);

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .single();

      if (profileError) throw profileError;

      const { data: areasData } = await supabase
        .from("professor_areas_atuacao")
        .select("localizacao")
        .eq("professor_id", id);

      setProfessor({
        id: profileData.id,
        nome: profileData.name,
        bio: profileData.bio,
        categorias: profileData.professor_categorias || [],
        especialidades: profileData.professor_especialidades || [],
        areas_atuacao: areasData?.map((a) => a.localizacao) || [],
        cidade: profileData.city,
        estado: profileData.state,
        whatsapp: profileData.professor_whatsapp,
        foto_url: profileData.foto_url,
        preco_hora: profileData.professor_preco_hora,
        cbt: profileData.professor_cbt,
      });
      setPlanType(profileData.plan_type);

      // ✅ NOVO: Registrar visualização
      registrarVisualizacao(profileData.id);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os detalhes do professor.");
    } finally {
      setLoading(false);
    }
  }

  // ✅ NOVO: Função para registrar visualização (máx 3 por dia)
  async function registrarVisualizacao(professorId: string) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) return;
      
      // Contar visualizações de hoje
      const hoje = new Date();
      const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
      const { count } = await supabase
        .from("perfil_visualizacoes")
        .select("id", { count: "exact", head: true })
        .eq("perfil_id", professorId)
        .eq("usuario_id", user.id)
        .gte("visualizado_em", inicioHoje.toISOString());
      
      // Inserir apenas se não atingiu o limite de 3
      if ((count || 0) < 3) {
        await supabase
          .from("perfil_visualizacoes")
          .insert({
            perfil_id: professorId,
            usuario_id: user.id,
          });
      }
    } catch (error) {
      console.warn("Erro ao registrar visualização:", error);
    }
  }

  function openWhatsApp() {
    if (!professor?.whatsapp) return;
    const cleaned = professor.whatsapp.replace(/\D/g, "");
    const message = `Olá, ${professor.nome}! Vi seu perfil no +Tennis e gostaria de agendar uma aula.`;
    const url = `https://wa.me/55${cleaned}?text=${encodeURIComponent(message)}`;
    Linking.openURL(url);
  }

  function handleAgendarAula() {
    if (!professor?.whatsapp) {
      Alert.alert("Atenção", "Professor não possui WhatsApp cadastrado.");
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

  if (!professor) {
    return (
      <View style={styles.container}>
        <AppHeader title="Erro" showBack={true} showNotifications={false} />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color="#EF4444" />
          <Text style={styles.errorText}>Professor não encontrado</Text>
        </View>
      </View>
    );
  }

  const urlNormalizada = normalizeImageUrl(professor.foto_url);

  return (
    <View style={styles.container}>
      <AppHeader title="Professor de Tênis" showBack={true} showNotifications={false} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER - Foto + Nome + Badge Premium */}
        <View style={styles.headerSection}>
          {urlNormalizada ? (
            <Image
              source={{ uri: urlNormalizada }}
              style={styles.profilePhoto}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.profilePhoto, styles.photoPlaceholder]}>
              <Ionicons name="person" size={50} color="#9CA3AF" />
            </View>
          )}

          <Text style={styles.professorName}>{professor.nome}</Text>

          {planType === 'premium' && (
            <View style={styles.premiumBadgeHeader}>
              <Ionicons name="tennisball" size={13} color="#FFFFFF" />
              <Text style={styles.premiumBadgeHeaderText}>Premium</Text>
            </View>
          )}
        </View>

        {/* SOBRE O PROFISSIONAL */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sobre o Profissional</Text>
          <View style={styles.card}>
            <Text style={styles.bioText}>
              {professor.bio || "Experiente com adultos e diversos níveis!"}
            </Text>
          </View>
        </View>

        {/* CATEGORIAS QUE ENSINA */}
        {professor.categorias.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Categorias que Ensina</Text>
            <View style={styles.categoriasGrid}>
              {professor.categorias.map((cat, index) => (
                <View key={index} style={styles.categoriaCard}>
                  <Ionicons name="tennisball" size={24} color="#6D4AFF" style={{ marginBottom: 6 }} />
                  <Text style={styles.categoriaText}>{cat}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ÁREAS DE ATUAÇÃO */}
        {professor.areas_atuacao.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Áreas de Atuação</Text>
            <View style={styles.card}>
              {professor.areas_atuacao.map((area, index) => (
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
                {professor.cidade} - {professor.estado}
              </Text>
            </View>

            {planType === 'premium' && professor.whatsapp && (
              <View style={styles.infoRow}>
                <Ionicons name="logo-whatsapp" size={24} color="#6D4AFF" />
                <Text style={styles.infoText}>{professor.whatsapp}</Text>
              </View>
            )}

            {planType !== 'premium' && (
              <View style={styles.premiumBanner}>
                <Ionicons name="lock-closed" size={16} color="#B8860B" />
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
            {professor.preco_hora && (
              <View style={styles.diferencialRow}>
                <View style={styles.checkCircle}>
                  <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.diferencialText}>
                  Aulas a partir de R$ {professor.preco_hora.toFixed(0)}/hora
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

            {professor.cbt && (
              <View style={styles.diferencialRow}>
                <View style={styles.checkCircle}>
                  <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.diferencialText}>
                  Registro CBT: {professor.cbt}
                </Text>
              </View>
            )}
          </View>
        </View>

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
          <Text style={styles.agendarButtonText}>Agendar Aula</Text>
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
  headerSection: {
    alignItems: "center",
    paddingVertical: 24,
    paddingHorizontal: 16,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  profilePhoto: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 16,
    backgroundColor: "#E5E7EB",
  },
  photoPlaceholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  professorName: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
  },
  premiumBadgeHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 8,
  },
  premiumBadgeHeaderText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    marginLeft: 4,
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 16,
  },
  bioText: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
  categoriasGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  categoriaCard: {
    width: "48%",
    backgroundColor: "#FFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderLeftWidth: 4,
    borderLeftColor: "#6D4AFF",
    padding: 16,
    alignItems: "center",
  },
  categoriaText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1F2937",
    textAlign: "center",
  },
  areaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  areaText: {
    fontSize: 14,
    color: "#4B5563",
    marginLeft: 12,
    flex: 1,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  infoText: {
    fontSize: 14,
    color: "#4B5563",
    marginLeft: 12,
    flex: 1,
  },
  premiumBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
  },
  premiumText: {
    fontSize: 12,
    color: "#92400E",
    marginLeft: 8,
    flex: 1,
  },
  diferencialRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#10B981",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  diferencialText: {
    fontSize: 14,
    color: "#4B5563",
    flex: 1,
  },
  bottomButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  agendarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  agendarButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
    marginLeft: 8,
  },
});
