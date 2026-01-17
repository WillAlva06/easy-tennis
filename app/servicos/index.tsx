// app/servicos/index.tsx
// Página de Serviços de Saúde - COM DADOS REAIS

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
  plan_type?: string; // free ou premium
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
  const [raioMaximo, setRaioMaximo] = useState<number>(50); // Raio padrão: 50km
  const [showRaioModal, setShowRaioModal] = useState(false);
  const [tipoFiltro, setTipoFiltro] = useState<string>("todos"); // Filtro por profissão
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
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      const location = await Location.getCurrentPositionAsync({});
      setUserLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    } catch (error) {
    }
  }

  async function loadServicos() {
    try {
      setLoading(true);

      // Buscar servicos
      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, bio, city, state, latitude, longitude, telefone, whatsapp, foto_url, servico_preco_medio, servico_especialidades, servico_whatsapp, categoria_servico, plan_type")
        .eq("tipo_conta", "empresa")
        .eq("tipo_empresa", "servico")
        .order("name");

      if (error) throw error;

      // Buscar avaliações e áreas para cada servico
      const servicosComDados = await Promise.all(
        (data || []).map(async (profile: any) => {
          // Buscar avaliações
          const { data: avaliacoes } = await supabase
            .from("avaliacoes")
            .select("nota")
            .eq("avaliado_id", profile.id)
            .eq("tipo_avaliado", "servico");

          // Buscar áreas de atuação
          const { data: areas } = await supabase
            .from("servico_areas_atuacao")
            .select("local")
            .eq("servico_id", profile.id)
            .limit(3);

          const avaliacaoMedia =
            avaliacoes && avaliacoes.length > 0
              ? avaliacoes.reduce((acc, curr) => acc + curr.nota, 0) / avaliacoes.length
              : 0;

          const servico = {
            id: profile.id,
            nome: profile.name,
            descricao: profile.bio,
            especialidade: profile.servico_especialidades?.[0] || null,
            especialidades: profile.servico_especialidades || [],
            cidade: profile.city || "Não informado",
            estado: profile.state || "",
            latitude: profile.latitude,
            longitude: profile.longitude,
            telefone: profile.telefone,
            whatsapp: profile.servico_whatsapp || profile.whatsapp,
            foto_url: profile.foto_url,
            preco_medio: profile.servico_preco_medio ? parseFloat(profile.servico_preco_medio) : null,
            avaliacao: Number(avaliacaoMedia.toFixed(1)),
            total_avaliacoes: avaliacoes?.length || 0,
            areas_atuacao: areas?.map(a => a.local) || [],
            tipo: profile.categoria_servico || "servico",
            plan_type: profile.plan_type || "free",
          };
          
          // Calcular distância se tiver localização
          if (userLocation && servico.latitude && servico.longitude) {
            const distancia = calculateDistance(
              userLocation.latitude,
              userLocation.longitude,
              servico.latitude,
              servico.longitude
            );
            return { ...servico, distancia };
          }
          return servico;
        })
      );

      setServicos(servicosComDados);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  }

  function calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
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
    let filtered = [...servicos];

    // Filtrar por tipo de profissão
    if (tipoFiltro !== "todos") {
      filtered = filtered.filter(servico => servico.tipo === tipoFiltro);
    }

    // Filtrar por raio de distância (mas mostrar todos se não tiver localização)
    if (userLocation && raioMaximo > 0 && raioMaximo < 999) {
      filtered = filtered.filter(servico => {
        // Se o serviço não tem distância calculada, mostrar mesmo assim
        if (!servico.distancia) return true;
        return servico.distancia <= raioMaximo;
      });
    }

    // Filtrar por texto de busca
    if (searchText.trim()) {
      const search = searchText.toLowerCase();
      filtered = filtered.filter(
        (servico) =>
          servico.nome.toLowerCase().includes(search) ||
          servico.cidade.toLowerCase().includes(search) ||
          servico.especialidade?.toLowerCase().includes(search) ||
          servico.descricao?.toLowerCase().includes(search)
      );
    }

    filtered.sort((a, b) => {
      switch (sortBy) {
        case "distancia":
          return (a.distancia || 999) - (b.distancia || 999);
        case "avaliacao":
          return (b.avaliacao || 0) - (a.avaliacao || 0);
        case "preco":
          return (a.preco_medio || 999) - (b.preco_medio || 999);
        default:
          return 0;
      }
    });

    setServicosFiltrados(filtered);
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadUserLocation();
    await loadServicos();
    setRefreshing(false);
  }

  function openWhatsApp(whatsapp: string | null) {
    if (!whatsapp) return;
    const cleaned = whatsapp.replace(/\D/g, "");
    const url = `https://wa.me/55${cleaned}`;
    Linking.openURL(url);
  }

  function renderServicoCard({ item }: { item: Servico }) {
    const tipoLabel = TIPO_SERVICO_LABELS[item.tipo] || item.tipo;
    const tipoIcon = TIPO_SERVICO_ICONS[item.tipo] || "person";
    const especialidadesLista = item.especialidades.slice(0, 3);

    return (
      <TouchableOpacity 
        style={styles.card} 
        activeOpacity={0.9}
        onPress={() => router.push({ pathname: '/servicos/[id]', params: { id: item.id } } as any)}
      >
        {/* Header: Foto + Nome + Especialidades */}
        <View style={styles.cardHeader}>
          {/* Foto grande */}
          <View style={styles.photoContainer}>
            {(() => {
              const urlNormalizada = normalizeImageUrl(item.foto_url);
              return urlNormalizada ? (
                <Image 
                  source={{ uri: urlNormalizada }} 
                  style={styles.photoLarge}
                  onError={(e) => {
                  }}
                />
              ) : (
                <View style={styles.photoPlaceholderLarge}>
                  <Ionicons name="person" size={48} color="#9CA3AF" />
                </View>
              );
            })()}
            
            {/* Badge Premium */}
            {item.plan_type === 'premium' && (
              <View style={styles.premiumBadgeCard}>
                <Ionicons name="star" size={10} color="#FFD700" />
                <Text style={styles.premiumBadgeCardText}>PREMIUM</Text>
              </View>
            )}
          </View>

          {/* Nome + Tipo + Especialidades */}
          <View style={styles.headerRight}>
            <Text style={styles.servicoName}>{item.nome}</Text>
            <Text style={styles.tipoServicoLabel}>{tipoLabel}</Text>
            {especialidadesLista.length > 0 && (
              <View>
                <Text style={styles.especialidadesLabel}>Especialidades</Text>
                <Text style={styles.especialidadesText} numberOfLines={1}>
                  {especialidadesLista.join(" • ")}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Divisória */}
        <View style={styles.sectionDivider} />

        {/* Seção: Sobre o servico */}
        {item.descricao && (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Sobre o servico:</Text>
              <Text style={styles.sectionContent} numberOfLines={3}>
                {item.descricao}
              </Text>
            </View>
            <View style={styles.sectionDivider} />
          </>
        )}

        {/* Seção: Área de atuação */}
        {item.areas_atuacao && item.areas_atuacao.length > 0 && (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Área de atuação</Text>
              <Text style={styles.areasText} numberOfLines={2}>
                {item.areas_atuacao.join(" / ")}
              </Text>
            </View>
            <View style={styles.sectionDivider} />
          </>
        )}

        {/* Grid de 3 colunas: Preço | Avaliação | WhatsApp */}
        <View style={styles.bottomGrid}>
          {/* Preço médio */}
          {item.preco_medio && (
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>Preço médio</Text>
              <Text style={styles.gridValue}>R$ {item.preco_medio.toFixed(0)}</Text>
            </View>
          )}

          {/* Avaliação */}
          <View style={styles.gridItem}>
            <Text style={styles.gridLabel}>Avaliação</Text>
            <View style={styles.ratingContainer}>
              <Ionicons name="star" size={14} color="#F59E0B" />
              <Text style={styles.gridValue}>
                {item.avaliacao > 0 ? item.avaliacao.toFixed(1) : "Novo"}
              </Text>
              {item.total_avaliacoes > 0 && (
                <Text style={styles.ratingCount}>({item.total_avaliacoes})</Text>
              )}
            </View>
          </View>

          {/* WhatsApp */}
          <TouchableOpacity
            style={styles.gridItemButton}
            onPress={(e) => {
              e.stopPropagation();
              openWhatsApp(item.whatsapp);
            }}
          >
            <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
            <Text style={styles.whatsappLabel}>WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Servicos" subtitle="Encontre profissionais" showBack />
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

      {/* Filtro de Profissão */}
      <View style={styles.tipoFiltroContainer}>
        <TouchableOpacity
          style={styles.tipoSelectButton}
          onPress={() => setShowTipoModal(true)}
        >
          <Ionicons name="briefcase-outline" size={20} color="#6D4AFF" />
          <Text style={styles.tipoSelectText}>
            {tipoFiltro === "todos" ? "Todas as profissões" : TIPO_SERVICO_LABELS[tipoFiltro]}
          </Text>
          <Ionicons name="chevron-down" size={20} color="#6D4AFF" />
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
            <Ionicons name="people-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyText}>
              {searchText ? "Nenhum serviço encontrado" : "Nenhum serviço disponível"}
            </Text>
          </View>
        }
      />

      {/* Modal de Filtro por Profissão */}
      <Modal
        visible={showTipoModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTipoModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowTipoModal(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Filtrar por profissão</Text>

            <TouchableOpacity
              style={[styles.sortOption, tipoFiltro === "todos" && styles.sortOptionActive]}
              onPress={() => {
                setTipoFiltro("todos");
                setShowTipoModal(false);
              }}
            >
              <Ionicons name="apps-outline" size={20} color={tipoFiltro === "todos" ? "#6D4AFF" : "#6B7280"} />
              <Text style={[styles.sortOptionText, tipoFiltro === "todos" && styles.sortOptionTextActive]}>
                Todas as profissões
              </Text>
            </TouchableOpacity>

            {Object.entries(TIPO_SERVICO_LABELS).map(([key, label]) => (
              <TouchableOpacity
                key={key}
                style={[styles.sortOption, tipoFiltro === key && styles.sortOptionActive]}
                onPress={() => {
                  setTipoFiltro(key);
                  setShowTipoModal(false);
                }}
              >
                <Ionicons name={TIPO_SERVICO_ICONS[key]} size={20} color={tipoFiltro === key ? "#6D4AFF" : "#6B7280"} />
                <Text style={[styles.sortOptionText, tipoFiltro === key && styles.sortOptionTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowTipoModal(false)}
            >
              <Text style={styles.closeButtonText}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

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
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Ordenar por</Text>

            <TouchableOpacity
              style={[styles.sortOption, sortBy === "distancia" && styles.sortOptionActive]}
              onPress={() => {
                setSortBy("distancia");
                setShowSortModal(false);
              }}
            >
              <Ionicons name="location-outline" size={20} color={sortBy === "distancia" ? "#6D4AFF" : "#6B7280"} />
              <Text style={[styles.sortOptionText, sortBy === "distancia" && styles.sortOptionTextActive]}>
                Distância
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sortOption, sortBy === "avaliacao" && styles.sortOptionActive]}
              onPress={() => {
                setSortBy("avaliacao");
                setShowSortModal(false);
              }}
            >
              <Ionicons name="star-outline" size={20} color={sortBy === "avaliacao" ? "#6D4AFF" : "#6B7280"} />
              <Text style={[styles.sortOptionText, sortBy === "avaliacao" && styles.sortOptionTextActive]}>
                Avaliação
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sortOption, sortBy === "preco" && styles.sortOptionActive]}
              onPress={() => {
                setSortBy("preco");
                setShowSortModal(false);
              }}
            >
              <Ionicons name="cash-outline" size={20} color={sortBy === "preco" ? "#6D4AFF" : "#6B7280"} />
              <Text style={[styles.sortOptionText, sortBy === "preco" && styles.sortOptionTextActive]}>
                Preço
              </Text>
            </TouchableOpacity>
          </View>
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
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Raio de busca</Text>
            <Text style={styles.modalSubtitle}>Mostrar serviços em um raio de:</Text>

            {[10, 25, 50, 100, 999].map((raio) => (
              <TouchableOpacity
                key={raio}
                style={[
                  styles.sortOption,
                  raioMaximo === raio && styles.sortOptionActive,
                ]}
                onPress={() => {
                  setRaioMaximo(raio);
                  setShowRaioModal(false);
                }}
              >
                <Ionicons
                  name="location"
                  size={20}
                  color={raioMaximo === raio ? "#6D4AFF" : "#6B7280"}
                />
                <Text
                  style={[
                    styles.sortOptionText,
                    raioMaximo === raio && styles.sortOptionTextActive,
                  ]}
                >
                  {raio === 999 ? 'Sem limite' : `${raio} km`}
                </Text>
                {raioMaximo === raio && (
                  <Ionicons name="checkmark" size={20} color="#6D4AFF" />
                )}
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowRaioModal(false)}
            >
              <Text style={styles.closeButtonText}>Fechar</Text>
            </TouchableOpacity>
          </View>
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
  },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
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
    backgroundColor: "#FFF",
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
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginVertical: 12,
  },
  cardHeader: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16,
  },
  photoContainer: {
    position: "relative",
  },
  premiumBadgeCard: {
    position: "absolute",
    bottom:-20,
    left: 2,
    right: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  premiumBadgeCardText: {
    color: "#FFD700",
    fontSize: 8,
    fontWeight: "bold",
    letterSpacing: 0.3,
  },
  photoLarge: {
    width: 80,
    height: 80,
    borderRadius: 12,
  },
  photoPlaceholderLarge: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  headerRight: {
    flex: 1,
    justifyContent: "center",
  },
  servicoName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  tipoServicoLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
    marginBottom: 8,
  },
  especialidadesLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    marginBottom: 2,
  },
  especialidadesText: {
    fontSize: 13,
    color: "#6D4AFF",
    fontWeight: "700",
    lineHeight: 18,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 16,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  sectionContent: {
    fontSize: 14,
    color: "#1F2937",
    lineHeight: 20,
  },
  areasText: {
    fontSize: 14,
    color: "#1F2937",
    lineHeight: 20,
  },
  bottomGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  gridItem: {
    flex: 1,
    alignItems: "center",
  },
  gridLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    marginBottom: 4,
  },
  gridValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  ratingCount: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  gridItemButton: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  whatsappLabel: {
    fontSize: 11,
    color: "#25D366",
    fontWeight: "600",
  },
  specialtyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
  },
  specialtyText: {
    fontSize: 12,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  ratingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
  },
  // Estilos premium
  cardPremium: {
    borderWidth: 2,
    borderColor: "#F59E0B",
    shadowColor: "#F59E0B",
    shadowOpacity: 0.2,
  },
  premiumCornerBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F59E0B",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  cardHeaderPremium: {
    backgroundColor: "#FFFBEB",
  },
  premiumPhotoBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#F59E0B",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  premiumBadgeInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  premiumText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#F59E0B",
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  starsContainer: {
    flexDirection: "row",
    gap: 2,
  },
  newBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  newText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  especialidadesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 12,
  },
  especialidadeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  especialidadeChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  moreChip: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  moreChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#6B7280",
  },
  areasRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  areaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  areaChipText: {
    fontSize: 10,
    fontWeight: "500",
    color: "#6B7280",
  },
  description: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
    marginBottom: 12,
  },
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  infoItem: {
    flex: 1,
    minWidth: "45%",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  infoIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#F9FAFB",
    justifyContent: "center",
    alignItems: "center",
  },
  infoTextContainer: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  whatsappButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#25D366",
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  whatsappButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    width: "80%",
    maxWidth: 300,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 8,
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 16,
    textAlign: "center",
  },
  sortOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 8,
  },
  sortOptionActive: {
    backgroundColor: "#EEF2FF",
  },
  sortOptionText: {
    fontSize: 16,
    color: "#6B7280",
  },
  sortOptionTextActive: {
    color: "#6D4AFF",
    fontWeight: "600",
  },
  closeButton: {
    marginTop: 16,
    paddingVertical: 12,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    alignItems: "center",
  },
  closeButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  tipoFiltroContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  tipoSelectButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  tipoSelectText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
  },
});
