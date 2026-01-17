// app/ranking-elo.tsx
// Tela de ranking de jogadores por ELO Rating

import React, { useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  RefreshControl,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useEloRanking } from "@/hooks/useElo";
import EloBadge from "@/components/EloBadge";
import { Dropdown } from "react-native-element-dropdown";
import { ESTADOS, CITIES } from "@/utils/cities";
import BottomTabBar from '@/components/BottomTabBar';

const categorias = [
  { label: "Todas", value: "" },
  { label: "Avançado", value: "Avançado" },
  { label: "Intermediário A", value: "Intermediário A" },
  { label: "Intermediário B", value: "Intermediário B" },
  { label: "Intermediário C", value: "Intermediário C" },
  { label: "Básico", value: "Básico" },
  { label: "Iniciante", value: "Iniciante" },
];

export default function RankingEloScreen() {
  const [estado, setEstado] = useState("");
  const [cidade, setCidade] = useState("");
  const [categoria, setCategoria] = useState("");

  const { ranking, loading, refresh } = useEloRanking({
    estado: estado || undefined,
    cidade: cidade || undefined,
    categoria: categoria || undefined,
    limit: 100,
  });

  const availableCities = estado ? CITIES[estado] || [] : [];

  function renderItem({ item, index }: { item: any; index: number }) {
    const posicao = index + 1;
    const medalColor = 
      posicao === 1 ? "#FFD700" : 
      posicao === 2 ? "#C0C0C0" : 
      posicao === 3 ? "#CD7F32" : 
      "#6B7280";

    return (
      <TouchableOpacity
        style={styles.playerCard}
        onPress={() => router.push(`/atleta/${item.id}`)}
      >
        {/* Posição */}
        <View style={[styles.positionBadge, { backgroundColor: medalColor }]}>
          <Text style={styles.positionText}>{posicao}</Text>
        </View>

        {/* Foto */}
        <View style={styles.photoContainer}>
          {item.foto_url ? (
            <Image source={{ uri: item.foto_url }} style={styles.photo} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Ionicons name="person" size={24} color="#9CA3AF" />
            </View>
          )}
        </View>

        {/* Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.location} numberOfLines={1}>
            {item.cidade} - {item.estado}
          </Text>
          <Text style={styles.stats}>
            {item.total_partidas} partidas • {item.vitorias}V {item.derrotas}D
          </Text>
        </View>

        {/* ELO Badge */}
        <View style={styles.eloContainer}>
          <EloBadge elo={item.elo_rating} size="small" showLabel={false} />
          <Text style={styles.aproveitamento}>{item.aproveitamento}%</Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#6D4AFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Ranking ELO</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Filtros */}
      <View style={styles.filtersContainer}>
        <View style={styles.filterRow}>
          <View style={styles.filterItem}>
            <Text style={styles.filterLabel}>Estado</Text>
            <Dropdown
              data={[{ label: "Todos", value: "" }, ...ESTADOS]}
              labelField="label"
              valueField="value"
              value={estado}
              placeholder="Todos"
              style={styles.dropdown}
              onChange={(item) => {
                setEstado(item.value);
                setCidade("");
              }}
            />
          </View>

          <View style={styles.filterItem}>
            <Text style={styles.filterLabel}>Cidade</Text>
            <Dropdown
              data={[{ label: "Todas", value: "" }, ...availableCities]}
              labelField="label"
              valueField="value"
              value={cidade}
              placeholder="Todas"
              style={styles.dropdown}
              onChange={(item) => setCidade(item.value)}
              disable={!estado}
            />
          </View>
        </View>

        <View style={styles.filterRow}>
          <View style={styles.filterItem}>
            <Text style={styles.filterLabel}>Categoria</Text>
            <Dropdown
              data={categorias}
              labelField="label"
              valueField="value"
              value={categoria}
              placeholder="Todas"
              style={styles.dropdown}
              onChange={(item) => setCategoria(item.value)}
            />
          </View>
        </View>
      </View>

      {/* Info */}
      <View style={styles.infoBox}>
        <Ionicons name="information-circle" size={20} color="#6D4AFF" />
        <Text style={styles.infoText}>
          O ELO Rating é calculado automaticamente com base nos resultados das partidas.
          Quanto maior o ELO, melhor o desempenho do jogador.
        </Text>
      </View>

      {/* Lista */}
      {loading && ranking.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      ) : ranking.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="trophy-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyText}>Nenhum jogador encontrado</Text>
          <Text style={styles.emptySubtext}>
            Ajuste os filtros ou aguarde mais partidas serem registradas
          </Text>
        </View>
      ) : (
        <FlatList
          data={ranking}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={refresh} colors={["#6D4AFF"]} />
          }
        />
      )}
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  filtersContainer: {
    backgroundColor: "#FFF",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  filterRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  filterItem: {
    flex: 1,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 6,
  },
  dropdown: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EEF2FF",
    margin: 16,
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: "#4338CA",
    lineHeight: 16,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  playerCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  positionBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  positionText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "700",
  },
  photoContainer: {
    marginRight: 12,
  },
  photo: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  photoPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  infoContainer: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 2,
  },
  location: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 2,
  },
  stats: {
    fontSize: 11,
    color: "#9CA3AF",
  },
  eloContainer: {
    alignItems: "center",
    marginLeft: 8,
  },
  aproveitamento: {
    fontSize: 11,
    color: "#6B7280",
    marginTop: 4,
    fontWeight: "600",
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#6B7280",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 8,
  },
});
