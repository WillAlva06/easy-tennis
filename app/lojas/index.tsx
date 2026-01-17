// app/lojas/index.tsx
// Página de Lojas (artigos e equipamentos)

import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

interface Loja {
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
  total_produtos?: number;
  plan_type?: string; // free ou premium
}

type SortOption = "distancia" | "nome";
type LocationStatus = "loading" | "granted" | "denied" | "error";

export default function LojasScreen() {
  const router = useRouter();
  const [lojas, setLojas] = useState<Loja[]>([]);
  const [lojasFiltradas, setLojasFiltradas] = useState<Loja[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("distancia");
  const [showSortModal, setShowSortModal] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("loading");
  const [raioMaximo, setRaioMaximo] = useState<number>(50); // Raio padrão: 50km
  const [showRaioModal, setShowRaioModal] = useState(false);

  useEffect(() => {
    loadUserLocation();
    loadLojas();
  }, []);

  useEffect(() => {
    filterAndSortLojas();
  }, [searchText, sortBy, lojas, raioMaximo, userLocation]);

  // Recalcular distâncias quando localização do usuário mudar
  useEffect(() => {
    
    if (userLocation && lojas.length > 0) {
      const lojasComDistancia = lojas.map(loja => {
        if (loja.latitude && loja.longitude) {
          const distancia = calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            loja.latitude,
            loja.longitude
          );
          return { ...loja, distancia };
        } else {
        }
        return loja;
      });
      
      // Atualizar lojas E lojasFiltradas ao mesmo tempo
      setLojas(lojasComDistancia);
      
      // Aplicar filtros e ordenação
      let filtered = [...lojasComDistancia];
      if (searchText.trim()) {
        const search = searchText.toLowerCase();
        filtered = filtered.filter(
          (loja) =>
            loja.nome.toLowerCase().includes(search) ||
            loja.cidade.toLowerCase().includes(search) ||
            loja.endereco?.toLowerCase().includes(search)
        );
      }
      filtered.sort((a, b) => {
        if (sortBy === "distancia") {
          return (a.distancia || 999) - (b.distancia || 999);
        } else {
          return a.nome.localeCompare(b.nome);
        }
      });
      setLojasFiltradas(filtered);
    }
  }, [userLocation, lojas.length]); // Dispara quando GPS chega OU quando lojas são carregadas

  async function loadUserLocation() {
    try {
      setLocationStatus("loading");
      
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status !== "granted") {
        setLocationStatus("denied");
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      
      setUserLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
      setLocationStatus("granted");
      
    } catch (error) {
      setLocationStatus("error");
    }
  }

  async function loadLojas() {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, descricao, endereco, city, state, latitude, longitude, telefone, whatsapp, foto_url, plan_type")
        .eq("tipo_conta", "empresa")
        .eq("tipo_empresa", "loja")
        .order("name");

      if (error) throw error;

      const lojasComDistancia = (data || []).map((profile: any) => {
        const loja = {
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
          plan_type: profile.plan_type,
        };
        
        if (userLocation && loja.latitude && loja.longitude) {
          const distancia = calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            loja.latitude,
            loja.longitude
          );
          return { ...loja, distancia };
        }
        return loja;
      });

      // Ordenar Premium primeiro
      const lojasSorted = lojasComDistancia.sort((a: any, b: any) => {
        const aPremium = a.plan_type === 'premium';
        const bPremium = b.plan_type === 'premium';
        if (aPremium && !bPremium) return -1;
        if (!aPremium && bPremium) return 1;
        return 0;
      });

      setLojas(lojasSorted);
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

  function filterAndSortLojas() {
    let filtered = [...lojas];

    // Filtrar por raio de distância
    if (userLocation && raioMaximo > 0) {
      filtered = filtered.filter(loja => {
        if (!loja.distancia) return false;
        return loja.distancia <= raioMaximo;
      });
    }

    // Filtrar por texto de busca
    if (searchText.trim()) {
      const search = searchText.toLowerCase();
      filtered = filtered.filter(
        (loja) =>
          loja.nome.toLowerCase().includes(search) ||
          loja.cidade.toLowerCase().includes(search) ||
          loja.endereco?.toLowerCase().includes(search)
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

    setLojasFiltradas(filtered);
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadUserLocation();
    await loadLojas();
    setRefreshing(false);
  }

  function openWhatsApp(whatsapp: string | null) {
    if (!whatsapp) return;
    const cleaned = whatsapp.replace(/\D/g, "");
    const url = `https://wa.me/55${cleaned}`;
    Linking.openURL(url );
  }

  function renderLocationBanner() {
    // Barra removida - distância sempre visível nos cards
    return null;
    
    if (locationStatus === "loading") {
      return (
        <View style={styles.locationBanner}>
          <ActivityIndicator size="small" color="#6D4AFF" />
          <Text style={styles.locationBannerText}>Obtendo sua localização...</Text>
        </View>
      );
    }

    if (locationStatus === "denied") {
      return (
        <View style={[styles.locationBanner, styles.locationBannerWarning]}>
          <Ionicons name="location-outline" size={20} color="#F59E0B" />
          <Text style={[styles.locationBannerText, { color: "#F59E0B", flex: 1 }]}>
            Permissão de localização negada. Ative nas configurações do Expo Go.
          </Text>
          <TouchableOpacity onPress={loadUserLocation}>
            <Ionicons name="refresh" size={20} color="#F59E0B" />
          </TouchableOpacity>
        </View>
      );
    }

    if (locationStatus === "error") {
      return (
        <View style={[styles.locationBanner, styles.locationBannerError]}>
          <Ionicons name="warning-outline" size={20} color="#EF4444" />
          <Text style={[styles.locationBannerText, { color: "#EF4444", flex: 1 }]}>
            Erro ao obter localização. Tente novamente.
          </Text>
          <TouchableOpacity onPress={loadUserLocation}>
            <Ionicons name="refresh" size={20} color="#EF4444" />
          </TouchableOpacity>
        </View>
      );
    }

    if (locationStatus === "granted" && userLocation) {
      return (
        <View style={[styles.locationBanner, styles.locationBannerSuccess]}>
          <Ionicons name="checkmark-circle" size={20} color="#10B981" />
          <Text style={[styles.locationBannerText, { color: "#10B981" }]}>
            Localização ativa
          </Text>
        </View>
      );
    }

    return null;
  }

  function renderLojaCard({ item }: { item: Loja }) {
    return (
      <View style={styles.card}>
        <TouchableOpacity 
          activeOpacity={0.9}
          onPress={() => router.push({
            pathname: '/lojas/[id]',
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
                <Ionicons name="storefront" size={60} color="#9CA3AF" />
              </View>
            )}
            
            {/* Badge Premium */}
            {item.plan_type === 'premium' && (
              <View style={styles.premiumBadgeCard}>
                <Ionicons name="star" size={12} color="#FFD700" />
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

            {/* Descrição breve */}
            {item.descricao && (
              <Text style={styles.cardDescription} numberOfLines={2}>
                {item.descricao}
              </Text>
            )}

            {/* Linha com ícones: avaliação, distância e horário */}
            <View style={styles.infoRow}>
              {/* AVALIAÇÃO */}
              <View style={styles.infoItem}>
                <Ionicons name="star" size={16} color="#FFA500" />
                <Text style={styles.infoText}>4.9</Text>
              </View>

              {/* DISTÂNCIA - Sempre visível */}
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

              {/* HORÁRIO DE FUNCIONAMENTO */}
              {item.horario_funcionamento && (
                <View style={styles.infoItem}>
                  <Ionicons name="time-outline" size={16} color="#10B981" />
                  <Text style={styles.infoText} numberOfLines={1}>
                    {item.horario_funcionamento}
                  </Text>
                </View>
              )}
            </View>

            {/* Botões de ação */}
            <View style={styles.actionButtons}>
              {/* Botão Ver Rota */}
              {item.latitude && item.longitude && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.routeButton]}
                  onPress={(e) => {
                    e.stopPropagation();
                    const url = `https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}`;
                    Linking.openURL(url);
                  }}
                >
                  <Ionicons name="map" size={18} color="#6D4AFF" />
                  <Text style={styles.actionButtonText}>Ver rota</Text>
                </TouchableOpacity>
              )}
              
              {/* Botão WhatsApp - Só Premium */}
              {item.whatsapp && item.plan_type === 'premium' && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.whatsappButton]}
                  onPress={(e) => {
                    e.stopPropagation();
                    openWhatsApp(item.whatsapp);
                  }}
                >
                  <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
                  <Text style={styles.actionButtonText}>Falar com a loja</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader
          title="Lojas"
          subtitle="Artigos e equipamentos"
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
        title="Lojas"
        subtitle="Artigos e equipamentos"
        showBack={true}
      />

      {/* Banner de Status da Localização */}
      {renderLocationBanner()}

      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color="#9CA3AF" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar loja"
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
        data={lojasFiltradas}
        renderItem={renderLojaCard}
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
            <Ionicons name="storefront-outline" size={64} color="#9CA3AF" />
            <Text style={styles.emptyText}>Nenhuma loja encontrada</Text>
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
            <Text style={styles.modalSubtitle}>Mostrar lojas em um raio de:</Text>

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
  locationBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "#EEF2FF",
    borderBottomWidth: 1,
    borderBottomColor: "#C7D2FE",
  },
  locationBannerWarning: {
    backgroundColor: "#FEF3C7",
    borderBottomColor: "#FCD34D",
  },
  locationBannerError: {
    backgroundColor: "#FEE2E2",
    borderBottomColor: "#FCA5A5",
  },
  locationBannerSuccess: {
    backgroundColor: "#D1FAE5",
    borderBottomColor: "#6EE7B7",
  },
  locationBannerText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6D4AFF",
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
    color: "#FFD700",
    fontSize: 11,
    fontWeight: "bold",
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
    marginBottom: 8,
  },
  cardDescription: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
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
    fontSize: 14,
    fontWeight: "600",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 12,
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
    maxWidth: 400,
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
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 8,
    gap: 12,
  },
  modalOptionActive: {
    backgroundColor: "#F3F4F6",
  },
  modalOptionText: {
    flex: 1,
    fontSize: 16,
    color: "#6B7280",
  },
  modalOptionTextActive: {
    color: "#6D4AFF",
    fontWeight: "600",
  },
  modalCloseButton: {
    marginTop: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  modalCloseButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6D4AFF",
  },
});
