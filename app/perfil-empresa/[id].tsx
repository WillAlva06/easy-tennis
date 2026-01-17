// app/perfil-empresa/[id].tsx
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
import BottomTabBar from '@/components/BottomTabBar';

interface PerfilEmpresa {
  id: string;
  name: string;
  email: string;
  telefone?: string;
  whatsapp?: string;
  foto_url?: string;
  tipo_empresa: string;
  endereco?: string;
  cidade?: string;
  estado?: string;
  descricao?: string;
  especialidades?: string[];
  preco_aula?: number;
  experiencia_anos?: number;
  formacao?: string;
  horarios_disponiveis?: string;
  aceita_iniciantes?: boolean;
  latitude?: number;
  longitude?: number;
}

export default function PerfilEmpresaScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [perfil, setPerfil] = useState<PerfilEmpresa | null>(null);

  useEffect(() => {
    loadPerfil();
  }, [id]);

  async function loadPerfil() {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;

      setPerfil(data);
    } catch (error: any) {
      Alert.alert("Erro", "Não foi possível carregar o perfil");
      router.back();
    } finally {
      setLoading(false);
    }
  }

  function abrirWhatsApp() {
    if (!perfil?.whatsapp) return;

    const numero = perfil.whatsapp.replace(/\D/g, "");
    const url = `https://wa.me/55${numero}`;

    Alert.alert("WhatsApp", "Abrir conversa no WhatsApp?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Abrir",
        onPress: () => {
          Linking.openURL(url).catch(() => {
            Alert.alert("Erro", "Não foi possível abrir o WhatsApp");
          });
        },
      },
    ]);
  }

  function renderProfessor() {
    if (!perfil) return null;

    return (
      <>
        {/* Especialidades */}
        {perfil.especialidades && perfil.especialidades.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Especialidades</Text>
            <View style={styles.tagsContainer}>
              {perfil.especialidades.map((esp, index) => (
                <View key={index} style={styles.tag}>
                  <Text style={styles.tagText}>{esp}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Experiência e Formação */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Experiência</Text>

          {perfil.experiencia_anos && (
            <View style={styles.infoRow}>
              <Ionicons name="trophy-outline" size={20} color="#6B7280" />
              <Text style={styles.infoText}>
                {perfil.experiencia_anos} anos de experiência
              </Text>
            </View>
          )}

          {perfil.formacao && (
            <View style={styles.infoRow}>
              <Ionicons name="school-outline" size={20} color="#6B7280" />
              <Text style={styles.infoText}>{perfil.formacao}</Text>
            </View>
          )}

          {perfil.aceita_iniciantes && (
            <View style={styles.infoRow}>
              <Ionicons name="checkmark-circle-outline" size={20} color="#10B981" />
              <Text style={[styles.infoText, { color: "#10B981" }]}>
                Aceita iniciantes
              </Text>
            </View>
          )}
        </View>

        {/* Preços */}
        {perfil.preco_aula && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Valores</Text>
            <View style={styles.priceContainer}>
              <Ionicons name="pricetag" size={32} color="#6D4AFF" />
              <View style={styles.priceContent}>
                <Text style={styles.priceLabel}>Aula particular</Text>
                <Text style={styles.priceValue}>
                  R$ {perfil.preco_aula.toFixed(2)}
                </Text>
                <Text style={styles.priceHint}>por hora</Text>
              </View>
            </View>
          </View>
        )}

        {/* Horários */}
        {perfil.horarios_disponiveis && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Horários Disponíveis</Text>
            <Text style={styles.horariosText}>{perfil.horarios_disponiveis}</Text>
          </View>
        )}
      </>
    );
  }

  function renderLoja() {
    if (!perfil) return null;

    return (
      <>
        {/* Produtos/Serviços */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sobre a Loja</Text>
          {perfil.descricao ? (
            <Text style={styles.descricaoText}>{perfil.descricao}</Text>
          ) : (
            <Text style={styles.emptyText}>
              Nenhuma descrição disponível
            </Text>
          )}
        </View>

        {/* Horário de Funcionamento */}
        {perfil.horarios_disponiveis && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Horário de Funcionamento</Text>
            <Text style={styles.horariosText}>{perfil.horarios_disponiveis}</Text>
          </View>
        )}
      </>
    );
  }

  function renderAcademia() {
    if (!perfil) return null;

    return (
      <>
        {/* Sobre */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sobre a Academia</Text>
          {perfil.descricao ? (
            <Text style={styles.descricaoText}>{perfil.descricao}</Text>
          ) : (
            <Text style={styles.emptyText}>
              Nenhuma descrição disponível
            </Text>
          )}
        </View>

        {/* Horários */}
        {perfil.horarios_disponiveis && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Horário de Funcionamento</Text>
            <Text style={styles.horariosText}>{perfil.horarios_disponiveis}</Text>
          </View>
        )}
      </>
    );
  }

  function renderServico() {
    if (!perfil) return null;

    return (
      <>
        {/* Especialidades */}
        {perfil.especialidades && perfil.especialidades.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Especialidades</Text>
            <View style={styles.tagsContainer}>
              {perfil.especialidades.map((esp, index) => (
                <View key={index} style={styles.tag}>
                  <Text style={styles.tagText}>{esp}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Experiência e Formação */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Qualificações</Text>

          {perfil.formacao && (
            <View style={styles.infoRow}>
              <Ionicons name="school-outline" size={20} color="#6B7280" />
              <Text style={styles.infoText}>{perfil.formacao}</Text>
            </View>
          )}

          {perfil.experiencia_anos && (
            <View style={styles.infoRow}>
              <Ionicons name="trophy-outline" size={20} color="#6B7280" />
              <Text style={styles.infoText}>
                {perfil.experiencia_anos} anos de experiência
              </Text>
            </View>
          )}
        </View>

        {/* Descrição */}
        {perfil.descricao && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sobre</Text>
            <Text style={styles.descricaoText}>{perfil.descricao}</Text>
          </View>
        )}

        {/* Horários */}
        {perfil.horarios_disponiveis && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Horários de Atendimento</Text>
            <Text style={styles.horariosText}>{perfil.horarios_disponiveis}</Text>
          </View>
        )}
      </>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Perfil" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!perfil) {
    return (
      <View style={styles.container}>
        <AppHeader title="Perfil" showBack />
        <View style={styles.emptyContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyText}>Perfil não encontrado</Text>
        </View>
      </View>
    );
  }

  const tipoLabel = {
    professor: "Professor",
    loja: "Loja",
    academia: "Academia",
    servico: "Profissional",
  }[perfil.tipo_empresa] || "Empresa";

  return (
    <View style={styles.container}>
      <AppHeader title={tipoLabel} subtitle="Perfil público" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Header com Foto e Nome */}
        <View style={styles.headerCard}>
          <View style={styles.avatarContainer}>
            {perfil.foto_url ? (
              <Image source={{ uri: perfil.foto_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={48} color="#9CA3AF" />
              </View>
            )}
          </View>

          <Text style={styles.name}>{perfil.name}</Text>

          {perfil.cidade && perfil.estado && (
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={16} color="#6B7280" />
              <Text style={styles.locationText}>
                {perfil.cidade}, {perfil.estado}
              </Text>
            </View>
          )}

          {perfil.descricao && perfil.tipo_empresa === "professor" && (
            <Text style={styles.bio}>{perfil.descricao}</Text>
          )}
        </View>

        {/* Contato */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Contato</Text>

          {perfil.whatsapp && (
            <TouchableOpacity
              style={styles.contactButton}
              onPress={abrirWhatsApp}
            >
              <Ionicons name="logo-whatsapp" size={24} color="#25D366" />
              <View style={styles.contactContent}>
                <Text style={styles.contactLabel}>WhatsApp</Text>
                <Text style={styles.contactValue}>{perfil.whatsapp}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          )}

          {perfil.telefone && !perfil.whatsapp && (
            <View style={styles.contactRow}>
              <Ionicons name="call-outline" size={20} color="#6B7280" />
              <Text style={styles.contactText}>{perfil.telefone}</Text>
            </View>
          )}

          {perfil.email && (
            <View style={styles.contactRow}>
              <Ionicons name="mail-outline" size={20} color="#6B7280" />
              <Text style={styles.contactText}>{perfil.email}</Text>
            </View>
          )}

          {perfil.endereco && (
            <View style={styles.contactRow}>
              <Ionicons name="location-outline" size={20} color="#6B7280" />
              <Text style={styles.contactText}>{perfil.endereco}</Text>
            </View>
          )}
        </View>

        {/* Conteúdo específico por tipo */}
        {perfil.tipo_empresa === "professor" && renderProfessor()}
        {perfil.tipo_empresa === "loja" && renderLoja()}
        {perfil.tipo_empresa === "academia" && renderAcademia()}
        {perfil.tipo_empresa === "servico" && renderServico()}
      </ScrollView>
      <BottomTabBar />
    </View>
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
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
    textAlign: "center",
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  headerCard: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 24,
    marginBottom: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  avatarPlaceholder: {
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
  },
  name: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 8,
    textAlign: "center",
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  locationText: {
    fontSize: 14,
    color: "#6B7280",
  },
  bio: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 12,
  },
  contactButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    marginBottom: 8,
    gap: 12,
  },
  contactContent: {
    flex: 1,
  },
  contactLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 2,
  },
  contactValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  contactText: {
    fontSize: 14,
    color: "#1F2937",
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tag: {
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: "#1F2937",
    flex: 1,
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 16,
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
  },
  priceContent: {
    flex: 1,
  },
  priceLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  priceValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#6D4AFF",
    marginBottom: 2,
  },
  priceHint: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  horariosText: {
    fontSize: 14,
    color: "#1F2937",
    lineHeight: 20,
  },
  descricaoText: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
});
