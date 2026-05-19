import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Modal,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import { supabase } from "../../lib/supabase";
import { normalizeImageUrl } from "../../lib/imageUtils";
import BottomTabBar from '@/components/BottomTabBar';

interface Servico {
  id: string;
  nome: string;
  descricao: string | null;
  especialidade: string | null;
  especialidades: string[];
  cidade: string;
  estado: string;
  latitude: number | null;
  longitude: number | null;
  telefone: string | null;
  whatsapp: string | null;
  avaliacao: number;
  total_avaliacoes: number;
  foto_url: string | null;
  preco_medio: number | null;
  distancia?: number;
  areas_atuacao?: string[];
  tipo: string;
  plan_type?: string;
}

type SortOption = "distancia" | "avaliacao" | "preco";

const TIPO_SERVICO_LABELS: Record<string, string> = {
  nutricionista: "Nutricionista",
  fisioterapeuta: "Fisioterapeuta",
  educador_fisico: "Profissional de Educação Física",
  medico: "Médico",
  psicologo: "Psicólogo",
  massagista: "Massagista ou Massoterapeuta",
};

const TIPO_SERVICO_ICONS: Record<string, any> = {
  nutricionista: "nutrition",
  fisioterapeuta: "body",
  educador_fisico: "fitness",
  medico: "medical",
  psicologo: "happy",
  massagista: "hand-left",
};

export default function ServicosScreen() {
  const router = useRouter();
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [servicosFiltrados, setServicosFiltrados] = useState<Servico[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("distancia");
  const [showSortModal, setShowSortModal] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [raioMaximo, setRaioMaximo] = useState<number>(50);
  const [showRaioModal, setShowRaioModal] = useState(false);
  const [tipoFiltro, setTipoFiltro] = useState<string>("todos");
  const [showTipoModal, setShowTipoModal] = useState(false);

  useEffect(() => {
    loadUserLocation();
    loadServicos();
  }, []);

  useEffect(() => {
    filterAndSortServicos();
  }, [searchText, sortBy, servicos, raioMaximo, userLocation, tipoFiltro]);

  async function loadUserLocation() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('city, state, latitude, longitude')
          .eq('id', user.id)
          .single();
        
        if (profile) {
          if (profile.latitude && profile.longitude) {
            const lat = typeof profile.latitude === 'string' ? parseFloat(profile.latitude) : profile.latitude;
            const lon = typeof profile.longitude === 'string' ? parseFloat(profile.longitude) : profile.longitude;
            setUserLocation({
              latitude: lat,
              longitude: lon,
            });
          }
        }
      }
    } catch (error) {
    }
  }

  async function loadServicos() {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, bio, descricao, city, state, latitude, longitude, telefone, whatsapp, foto_url, categoria_servico, servico_preco_medio, servico_especialidades, servico_whatsapp, plan_type")
        .eq("tipo_conta", "empresa")
        .eq("tipo_empresa", "servico")
        .order("name");

      if (error) throw error;

      const servicosComDados = await Promise.all(
        (data || []).map(async (profile: any) => {
          const { data: avaliacoes } = await supabase
            .from("avaliacoes")
            .select("nota")
            .eq("avaliado_id", profile.id)
            .eq("tipo_avaliado", "servico");

          const { data: areas } = await supabase
            .from("servico_areas_atuacao")
            .select("local")
            .eq("servico_id", profile.id)
            .limit(3);

          const avaliacaoMedia =
            avaliacoes && avaliacoes.length > 0
              ? avaliacoes.reduce((acc, curr) => acc + curr.nota, 0) / avaliacoes.length
              : 0;

          let distancia: number | undefined;
          const lat = typeof profile.latitude === 'string' ? parseFloat(profile.latitude) : profile.latitude;
          const lon = typeof profile.longitude === 'string' ? parseFloat(profile.longitude) : profile.longitude;
          if (userLocation && lat && lon) {
            distancia = calcularDistancia(
              userLocation.latitude,
              userLocation.longitude,
              lat,
              lon
            );
          }

          console.log('🔍 SERVICO RAW:', profile.id, '| bio:', profile.bio, '| descricao:', profile.descricao);

          const servico = {
            id: profile.id,
            nome: profile.name,
            descricao: profile.descricao || profile.bio,
            especialidade: profile.servico_especialidades?.[0] || null,
            especialidades: profile.servico_especialidades || [],
            cidade: profile.city || "Não informado",
            estado: profile.state || "",
            latitude: profile.latitude,
            longitude: profile.longitude,
            telefone: profile.telefone,
            whatsapp: profile.servico_whatsapp || profile.whatsapp,
            foto_url: profile.foto_url,
            preco_medio: profile.servico_preco_medio,
            avaliacao: avaliacaoMedia,
            total_avaliacoes: avaliacoes?.length || 0,
            areas_atuacao: areas?.map((a: any) => a.local) || [],
            tipo: profile.categoria_servico,
            plan_type: profile.plan_type,
            distancia,
          };

          return servico;
        })
      );

      setServicos(servicosComDados);
      setLoading(false);
    } catch (error) {
      setLoading(false);
    }
  }

  function calcularDistancia(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function filterAndSortServicos() {
    let filtrados = servicos;

    if (searchText) {
      filtrados = filtrados.filter((s) =>
        s.nome.toLowerCase().includes(searchText.toLowerCase())
      );
    }

    if (tipoFiltro !== "todos") {
      filtrados = filtrados.filter((s) => s.tipo === tipoFiltro);
    }

    if (userLocation && raioMaximo) {
      filtrados = filtrados.filter((s) => !s.distancia || s.distancia <= raioMaximo);
    }

    if (sortBy === "distancia" && userLocation) {
      filtrados.sort((a, b) => (a.distancia || Infinity) - (b.distancia || Infinity));
    } else if (sortBy === "avaliacao") {
      filtrados.sort((a, b) => b.avaliacao - a.avaliacao);
    } else if (sortBy === "preco") {
      filtrados.sort((a, b) => (a.preco_medio || 0) - (b.preco_medio || 0));
    }

    setServicosFiltrados(filtrados);
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadServicos();
    setRefreshing(false);
  }

  function openWhatsApp(whatsapp: string | null, nome: string) {
    if (!whatsapp) return;
    const cleaned = whatsapp.replace(/\D/g, "");
    const message = `Olá, ${nome}! Vi seu perfil no +Tennis e gostaria de agendar uma consulta.`;
    const encodedMessage = encodeURIComponent(message);
    const url = `https://wa.me/55${cleaned}?text=${encodedMessage}`;
    Linking.openURL(url);
  }

  function renderServicoCard({ item }: { item: Servico }) {
    const urlNormalizada = normalizeImageUrl(item.foto_url);
    const tipoLabel = TIPO_SERVICO_LABELS[item.tipo] || item.tipo;

    return (
      <View style={styles.card}>
        {/* PARTE SUPERIOR: Foto, Badge, Nome, Tipo, Especialidades, Preço */}
        <TouchableOpacity 
          style={styles.cardTop}
          activeOpacity={0.9}
          onPress={() => router.push({ pathname: '/servicos/[id]', params: { id: item.id } } as any)}
        >
          <View style={styles.topContent}>
            {/* Foto pequena + Badge */}
            <View style={styles.photoContainer}>
              {urlNormalizada ? (
                <Image 
                  source={{ uri: urlNormalizada }} 
                  style={styles.photoSmall}
                />
              ) : (
                <View style={styles.photoPlaceholderSmall}>
                  <Ionicons name="person" size={24} color="#9CA3AF" />
                </View>
              )}
              
              {item.plan_type === 'premium' && (
                <View style={styles.premiumBadgeSmall}>
                  <Ionicons name="tennisball" size={8} color="#fff" />
                  <Text style={styles.premiumBadgeSmallText}>PREMIUM</Text>
                </View>
              )}
            </View>

            {/* Info: Nome, Tipo, Especialidades */}
            <View style={styles.topInfo}>
              <Text style={styles.servicoName}>{item.nome}</Text>
              <Text style={styles.servicoType}>{tipoLabel}</Text>
              {item.especialidades.length > 0 && (
                <Text style={styles.especialidadesText} numberOfLines={1}>
                  {item.especialidades.slice(0, 3).join(" • ")}
                </Text>
              )}
              {item.preco_medio && (
                <View style={styles.priceRow}>
                  <Ionicons name="cash" size={14} color="#6D4AFF" />
                  <Text style={styles.priceValue}>R$ {item.preco_medio.toFixed(0)}/h</Text>
                </View>
              )}
            </View>
          </View>
        </TouchableOpacity>

        {/* PARTE DO MEIO: Descrição */}
        {(item.descricao && item.descricao.trim().length > 0) ? (
          <View style={styles.cardMiddle}>
            <Text style={styles.descriptionText} numberOfLines={2}>
              {item.descricao}
            </Text>
          </View>
        ) : null}

        {/* PARTE INFERIOR: Botões */}
        <View style={styles.cardBottom}>
          <TouchableOpacity 
            style={[styles.actionButton, styles.verMaisButton]}
            onPress={() => router.push({ pathname: '/servicos/[id]', params: { id: item.id } } as any)}
          >
            <Text style={styles.verMaisText}>Ver mais</Text>
            <Ionicons name="chevron-forward" size={16} color="#6D4AFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.whatsappButton]}
            onPress={() => openWhatsApp(item.whatsapp, item.nome)}
          >
            <Ionicons name="logo-whatsapp" size={18} color="#FFF" />
            <Text style={styles.whatsappButtonText}>WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Serviços" subtitle="Encontre profissionais" showBack />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Serviços" subtitle="Encontre profissionais" showBack />

      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color="#9CA3AF" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar serviço"
            value={searchText}
            onChangeText={setSearchText}
            placeholderTextColor="#9CA3AF"
          />
        </View>

        <TouchableOpacity
          style={styles.raioButton}
          onPress={() => setShowRaioModal(true)}
        >
          <Ionicons name="location" size={20} color="#6D4AFF" />
          <Text style={styles.raioButtonText}>{raioMaximo}km</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setShowSortModal(true)}
        >
          <Ionicons name="options-outline" size={24} color="#6D4AFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={servicosFiltrados}
        renderItem={renderServicoCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="briefcase-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyText}>
              {searchText ? "Nenhum serviço encontrado" : "Nenhum serviço disponível"}
            </Text>
          </View>
        }
      />

      {/* Modal de Ordenação */}
      <Modal
        visible={showSortModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSortModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowSortModal(false)}
        >
          <TouchableOpacity style={styles.modalContent} activeOpacity={1}>
            <Text style={styles.modalTitle}>Ordenar por</Text>
            {(["avaliacao", "preco", "distancia"] as SortOption[]).map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.modalOption,
                  sortBy === option && styles.modalOptionSelected,
                ]}
                onPress={() => {
                  setSortBy(option);
                  setShowSortModal(false);
                }}
              >
                <Text
                  style={[
                    styles.modalOptionText,
                    sortBy === option && styles.modalOptionTextSelected,
                  ]}
                >
                  {option === "avaliacao"
                    ? "Avaliação"
                    : option === "preco"
                    ? "Preço"
                    : "Distância"}
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowSortModal(false)}
            >
              <Text style={styles.closeButtonText}>Fechar</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Modal de Raio */}
      <Modal
        visible={showRaioModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRaioModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowRaioModal(false)}
        >
          <TouchableOpacity style={styles.modalContent} activeOpacity={1}>
            <Text style={styles.modalTitle}>Raio de busca</Text>
            {[10, 25, 50, 100].map((raio) => (
              <TouchableOpacity
                key={raio}
                style={[
                  styles.modalOption,
                  raioMaximo === raio && styles.modalOptionSelected,
                ]}
                onPress={() => {
                  setRaioMaximo(raio);
                  setShowRaioModal(false);
                }}
              >
                <Text
                  style={[
                    styles.modalOptionText,
                    raioMaximo === raio && styles.modalOptionTextSelected,
                  ]}
                >
                  {raio}km
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowRaioModal(false)}
            >
              <Text style={styles.closeButtonText}>Fechar</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <BottomTabBar />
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
  searchContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 0,
    gap: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#1F2937",
  },
  raioButton: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 24,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 4,
  },
  raioButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  filterButton: {
    width: 48,
    height: 48,
    backgroundColor: "#F9FAFB",
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  listContainer: {
    padding: 20,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#dedede",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    overflow: "hidden",
  },
  cardTop: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topContent: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  photoContainer: {
    position: "relative",
  },
  photoSmall: {
    width: 60,
    height: 60,
    borderRadius: 8,
  },
  photoPlaceholderSmall: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  premiumBadgeSmall: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#6D4AFF",
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: -15,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  premiumBadgeSmallText: {
    fontSize: 8,
    fontWeight: "700",
    color: "#FFF",
  },
  topInfo: {
    flex: 1,
    gap: 4,
  },
  servicoName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  servicoType: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  especialidadesText: {
    fontSize: 12,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  priceValue: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  cardMiddle: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  descriptionText: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
  },
  cardBottom: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 8,
  },
  verMaisButton: {
    backgroundColor: "#EEF2FF",
    borderWidth: 1,
    borderColor: "#6D4AFF",
  },
  verMaisText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  whatsappButton: {
    backgroundColor: "#25D366",
  },
  whatsappButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingBottom: 100,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 20,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },
  modalOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: "#F9FAFB",
  },
  modalOptionSelected: {
    backgroundColor: "#EEF2FF",
  },
  modalOptionText: {
    fontSize: 14,
    color: "#6B7280",
  },
  modalOptionTextSelected: {
    color: "#6D4AFF",
    fontWeight: "600",
  },
  closeButton: {
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#6D4AFF",
    borderRadius: 8,
    alignItems: "center",
  },
  closeButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
});
