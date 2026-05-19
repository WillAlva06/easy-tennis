// app/academias/index.tsx
// Página de Academias (quadras e clubes) - VERSÃO CORRIGIDA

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

interface Academia {
  id: string;
  nome: string;
  descricao: string | null;
  endereco: string | null;
  cidade: string;
  estado: string;
  latitude: number | null;
  longitude: number | null;
  telefone: string | null;
  whatsapp: string | null;
  horario_funcionamento: string | null;
  imagem_url: string | null;
  distancia?: number;
  total_quadras: number; // Contagem real do banco
  plan_type?: string; // free ou premium
}

type SortOption = "distancia" | "nome";

export default function AcademiasScreen() {
  const router = useRouter();
  const [academias, setAcademias] = useState<Academia[]>([]);
  const [academiasFiltradas, setAcademiasFiltradas] = useState<Academia[]>([]);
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

  useEffect(() => {
    loadUserLocation();
    loadAcademias();
  }, []);

  useEffect(() => {
    filterAndSortAcademias();
  }, [searchText, sortBy, academias, raioMaximo, userLocation]);

  // Recalcular distâncias quando localização do usuário mudar
  useEffect(() => {
    if (userLocation && academias.length > 0) {
      const academiasComDistancia = academias.map(academia => {
        if (academia.latitude && academia.longitude) {
          const distancia = calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            academia.latitude,
            academia.longitude
          );
          return { ...academia, distancia };
        }
        return academia;
      });
      
      // Atualizar academias E academiasFiltradas ao mesmo tempo
      setAcademias(academiasComDistancia);
      
      // Aplicar filtros e ordenação
      let filtered = [...academiasComDistancia];
      if (searchText.trim()) {
        const search = searchText.toLowerCase();
        filtered = filtered.filter(
          (academia) =>
            academia.nome.toLowerCase().includes(search) ||
            academia.cidade.toLowerCase().includes(search) ||
            academia.endereco?.toLowerCase().includes(search)
        );
      }
      filtered.sort((a, b) => {
        if (sortBy === "distancia") {
          return (a.distancia || 999) - (b.distancia || 999);
        } else {
          return a.nome.localeCompare(b.nome);
        }
      });
      setAcademiasFiltradas(filtered);
    }
  }, [userLocation, academias.length]); // Dispara quando GPS chega OU quando academias são carregadas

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

  async function loadAcademias() {
    try {
      setLoading(true);

      // Buscar academias
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, name, descricao, endereco, city, state, latitude, longitude, telefone, whatsapp, foto_url, quadras_saibro, quadras_rapida, quadras_grama, plan_type")
        .eq("tipo_conta", "empresa")
        .eq("tipo_empresa", "academia")
        .order("name");

      if (profilesError) throw profilesError;

      // Buscar contagem de quadras para cada academia
      const academiasComQuadras = await Promise.all(
        (profiles || []).map(async (profile: any) => {
          // Buscar quadras ativas da academia
          const { data: quadrasData, error: quadrasError } = await supabase
            .from("quadras")
            .select("id")
            .eq("academia_id", profile.id)
            .eq("ativa", true);

          const totalQuadras = quadrasError ? 0 : (quadrasData?.length || 0);

          const academia = {
            id: profile.id,
            nome: profile.name,
            descricao: profile.descricao,
            endereco: profile.endereco,
            cidade: profile.city,
            estado: profile.state,
            latitude: profile.latitude,
            longitude: profile.longitude,
            telefone: profile.telefone,
            whatsapp: profile.whatsapp,
            horario_funcionamento: null,
            imagem_url: profile.foto_url,
            total_quadras: totalQuadras,
            plan_type: profile.plan_type,
          };

          // Calcular distância se tiver localização
          if (userLocation && academia.latitude && academia.longitude) {
            const distancia = calculateDistance(
              userLocation.latitude,
              userLocation.longitude,
              academia.latitude,
              academia.longitude
            );
            return { ...academia, distancia };
          }
          return academia;
        })
      );

      // Ordenar Premium primeiro
      const academiasSorted = academiasComQuadras.sort((a: any, b: any) => {
        const aPremium = a.plan_type === 'premium';
        const bPremium = b.plan_type === 'premium';
        if (aPremium && !bPremium) return -1;
        if (!aPremium && bPremium) return 1;
        return 0;
      });

      setAcademias(academiasSorted);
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

  function filterAndSortAcademias() {
    let filtered = [...academias];

    // Filtrar por raio de distância
    if (userLocation && raioMaximo > 0) {
      filtered = filtered.filter(academia => {
        if (!academia.distancia) return false;
        return academia.distancia <= raioMaximo;
      });
    }

    // Filtrar por texto de busca
    if (searchText.trim()) {
      const search = searchText.toLowerCase();
      filtered = filtered.filter(
        (academia) =>
          academia.nome.toLowerCase().includes(search) ||
          academia.cidade.toLowerCase().includes(search) ||
          academia.endereco?.toLowerCase().includes(search)
      );
    }

    filtered.sort((a, b) => {
      switch (sortBy) {
        case "distancia":
          return (a.distancia || 999) - (b.distancia || 999);
        case "nome":
          return a.nome.localeCompare(b.nome);
        default:
          return 0;
      }
    });

    setAcademiasFiltradas(filtered);
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadUserLocation();
    await loadAcademias();
    setRefreshing(false);
  }

  function renderAcademiaCard({ item }: { item: Academia }) {
    return (
      <View style={styles.card}>
        <TouchableOpacity 
          activeOpacity={0.9}
          onPress={() => router.push({
            pathname: '/academias/[id]',
            params: { id: item.id }
          } as any)}
        >
          <View style={styles.imageContainer}>
            {item.imagem_url ? (
              <Image 
                source={{ uri: normalizeImageUrl(item.imagem_url) || '' }} 
                style={styles.image}
              />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Ionicons name="tennisball" size={60} color="#9CA3AF" />
              </View>
            )}
            
            {/* Badge Premium */}
            {item.plan_type === 'premium' && (
              <View style={styles.premiumBadgeCard}>
                <Ionicons name="tennisball" size={12} color="#fff" />
                <Text style={styles.premiumBadgeCardText}>PREMIUM</Text>
              </View>
            )}
          </View>

          <View style={styles.cardContent}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.nome}
            </Text>

            <Text style={styles.cardAddress} numberOfLines={1}>
              {item.endereco || `${item.cidade} - ${item.estado}`}
            </Text>

            {/* Linha com ícones: quadras, avaliação e distância */}
            <View style={styles.infoRow}>
              {/* QUADRAS - sempre mostra */}
              <View style={styles.infoItem}>
                <Ionicons name="tennisball" size={16} color="#6D4AFF" />
                <Text style={styles.infoText}>
                  {item.total_quadras} {item.total_quadras === 1 ? "quadra" : "quadras"}
                </Text>
              </View>

              {/* AVALIAÇÃO - sempre mostra */}
              <View style={styles.infoItem}>
                <Ionicons name="star" size={16} color="#FFA500" />
                <Text style={styles.infoText}>4.9</Text>
              </View>

              {/* DISTÂNCIA - sempre visível */}
              <View style={styles.infoItem}>
                <Ionicons name="location" size={16} color="#EF4444" />
                <Text style={styles.infoText}>
                  {item.distancia !== undefined
                    ? item.distancia < 1
                      ? `${Math.round(item.distancia * 1000)}m (aprox.)`
                      : `${item.distancia.toFixed(1)}km (aprox.)`
                    : "Calculando..."}
                </Text>
              </View>
            </View>

            {/* Botões de ação - Condicional */}
            {item.total_quadras > 0 ? (
              <View style={styles.actionButtonsRow}>
                {/* Botão Ver Mais */}
                <TouchableOpacity 
                  style={[styles.actionButton, styles.verMaisButton]}
                  activeOpacity={0.7}
                  onPress={() => router.push({
                    pathname: '/academias/[id]',
                    params: { id: item.id }
                  } as any)}
                >
                  <Text style={styles.verMaisText}>Ver mais</Text>
                  <Ionicons name="chevron-forward" size={18} color="#6D4AFF" />
                </TouchableOpacity>

                {/* Botão Reservar Quadra */}
                <TouchableOpacity 
                  style={styles.reservarButtonFull}
                  activeOpacity={0.7}
                  onPress={() => router.push({
                    pathname: '/academias/[id]/reservar',
                    params: { id: item.id }
                  } as any)}
                >
                  <Text style={styles.reservarText}>Reservar quadra</Text>
                  <Ionicons name="calendar" size={18} color="#FFF" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.verMaisButtonFull}
                activeOpacity={0.7}
                onPress={() => router.push({
                  pathname: '/academias/[id]',
                  params: { id: item.id }
                } as any)}
              >
                <Text style={styles.verMaisText}>Ver mais</Text>
                <Ionicons name="chevron-forward" size={18} color="#6D4AFF" />
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader
          title="Academias"
          subtitle="Quadras e clubes"
          showBack={true}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Academias"
        subtitle="Quadras e clubes"
        showBack={true}
      />

      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={16} color="#9CA3AF" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar academia"
            placeholderTextColor="#9CA3AF"
            value={searchText}
            onChangeText={setSearchText}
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
          style={styles.sortButton}
          onPress={() => setShowSortModal(true)}
        >
          <Ionicons name="funnel" size={24} color="#6D4AFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={academiasFiltradas}
        renderItem={renderAcademiaCard}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#6D4AFF"]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="tennisball-outline" size={64} color="#9CA3AF" />
            <Text style={styles.emptyText}>Nenhuma academia encontrada</Text>
          </View>
        }
      />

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
              style={[
                styles.modalOption,
                sortBy === "distancia" && styles.modalOptionActive,
              ]}
              onPress={() => {
                setSortBy("distancia");
                setShowSortModal(false);
              }}
            >
              <Ionicons
                name="location"
                size={20}
                color={sortBy === "distancia" ? "#6D4AFF" : "#6B7280"}
              />
              <Text
                style={[
                  styles.modalOptionText,
                  sortBy === "distancia" && styles.modalOptionTextActive,
                ]}
              >
                Distância
              </Text>
              {sortBy === "distancia" && (
                <Ionicons name="checkmark" size={20} color="#6D4AFF" />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modalOption,
                sortBy === "nome" && styles.modalOptionActive,
              ]}
              onPress={() => {
                setSortBy("nome");
                setShowSortModal(false);
              }}
            >
              <Ionicons
                name="text"
                size={20}
                color={sortBy === "nome" ? "#6D4AFF" : "#6B7280"}
              />
              <Text
                style={[
                  styles.modalOptionText,
                  sortBy === "nome" && styles.modalOptionTextActive,
                ]}
              >
                Nome
              </Text>
              {sortBy === "nome" && (
                <Ionicons name="checkmark" size={20} color="#6D4AFF" />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowSortModal(false)}
            >
              <Text style={styles.modalCloseButtonText}>Fechar</Text>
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
            <Text style={styles.modalSubtitle}>Mostrar academias em um raio de:</Text>

            {[10, 25, 50, 100, 999].map((raio) => (
              <TouchableOpacity
                key={raio}
                style={[
                  styles.modalOption,
                  raioMaximo === raio && styles.modalOptionActive,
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
                    styles.modalOptionText,
                    raioMaximo === raio && styles.modalOptionTextActive,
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
              style={styles.modalCloseButton}
              onPress={() => setShowRaioModal(false)}
            >
              <Text style={styles.modalCloseButtonText}>Fechar</Text>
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
    backgroundColor: "#F3F4F6",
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
  searchInputContainer: {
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
  sortButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F9FAFB",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  listContent: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    overflow: "hidden",
    // Sombra mais forte e borda sutil
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  imageContainer: {
    width: "100%",
    height: 200,
    backgroundColor: "#F3F4F6",
    position: "relative",
  },
  premiumBadgeCard: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#5736dcff",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  premiumBadgeCardText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  image: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  imagePlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  cardContent: {
    padding: 16,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#6D4AFF",
    marginBottom: 6,
  },
  cardAddress: {
    fontSize: 14,
    color: "#9CA3AF",
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 14,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  infoText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 6,
    borderWidth: 1,
  },
  routeButton: {
    backgroundColor: "#F5F3FF",
    borderColor: "#C4B5FD",
  },
  whatsappButton: {
    backgroundColor: "#F0FDF4",
    borderColor: "#86EFAC",
  },
  actionButtonText: {
    fontSize: 11,
    fontWeight: "600",
  },
  actionButtonsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  verMaisButton: {
    backgroundColor: "#F5F3FF",
    borderColor: "#C4B5FD",
  },
  verMaisButtonFull: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#F5F3FF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C4B5FD",
    marginTop: 8,
  },
  verMaisText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  reservarButton: {
    backgroundColor: "#6D4AFF",
    borderColor: "#6D4AFF",
  },
  reservarButtonFull: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: "#6D4AFF",
    borderRadius: 10,
    borderWidth: 0,
  },
  reservarText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: "#6B7280",
    marginTop: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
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
  modalOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: "#F9FAFB",
  },
  modalOptionActive: {
    backgroundColor: "#EDE9FE",
  },
  modalOptionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
  modalOptionTextActive: {
    color: "#6D4AFF",
  },
  modalCloseButton: {
    marginTop: 12,
    paddingVertical: 16,
    alignItems: "center",
  },
  modalCloseButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
});
