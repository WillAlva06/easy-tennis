// components/PartidaFeedItem.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface PartidaFeedItemProps {
  partida: {
    id: string;
    ranking_id: string;
    ranking_nome: string;
    jogador1_nome: string;
    jogador2_nome: string;
    vencedor_id: string;
    sets_jogador1: number;
    sets_jogador2: number;
    games_detalhados: { j1: number; j2: number }[];
    tipo_partida: string;
    data_partida: string;
    pontos_jogador1: number;
    pontos_jogador2: number;
    validada: boolean;
  };
  userId?: string;
}

export default function PartidaFeedItem({ partida, userId }: PartidaFeedItemProps) {
  const router = useRouter();

  const vencedor = partida.vencedor_id === partida.jogador1_nome ? partida.jogador1_nome : partida.jogador2_nome;
  const isJogador1Vencedor = partida.sets_jogador1 > partida.sets_jogador2;

  // Formatar data
  const dataFormatada = new Date(partida.data_partida).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.7}
      onPress={() => router.push(`/rankings/${partida.ranking_id}`)}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="trophy" size={16} color="#7D3CFF" />
          <Text style={styles.rankingNome} numberOfLines={1}>
            {partida.ranking_nome}
          </Text>
        </View>

        <View style={styles.headerRight}>
          {!partida.validada && (
            <View style={styles.pendenteBadge}>
              <Ionicons name="time" size={12} color="#F59E0B" />
              <Text style={styles.pendenteText}>Pendente</Text>
            </View>
          )}
          <Text style={styles.data}>{dataFormatada}</Text>
        </View>
      </View>

      {/* Placar */}
      <View style={styles.placarContainer}>
        <View style={styles.jogadorRow}>
          <View style={styles.jogadorInfo}>
            {isJogador1Vencedor && <Ionicons name="trophy" size={16} color="#F59E0B" />}
            <Text style={[styles.jogadorNome, isJogador1Vencedor && styles.jogadorNomeVencedor]}>
              {partida.jogador1_nome}
            </Text>
          </View>

          <View style={styles.placarInfo}>
            <Text style={[styles.sets, isJogador1Vencedor && styles.setsVencedor]}>
              {partida.sets_jogador1}
            </Text>
            {partida.pontos_jogador1 > 0 && (
              <Text style={styles.pontos}>+{partida.pontos_jogador1} pts</Text>
            )}
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.jogadorRow}>
          <View style={styles.jogadorInfo}>
            {!isJogador1Vencedor && <Ionicons name="trophy" size={16} color="#F59E0B" />}
            <Text style={[styles.jogadorNome, !isJogador1Vencedor && styles.jogadorNomeVencedor]}>
              {partida.jogador2_nome}
            </Text>
          </View>

          <View style={styles.placarInfo}>
            <Text style={[styles.sets, !isJogador1Vencedor && styles.setsVencedor]}>
              {partida.sets_jogador2}
            </Text>
            {partida.pontos_jogador2 > 0 && (
              <Text style={styles.pontos}>+{partida.pontos_jogador2} pts</Text>
            )}
          </View>
        </View>
      </View>

      {/* Games Detalhados */}
      {partida.games_detalhados && partida.games_detalhados.length > 0 && (
        <View style={styles.gamesContainer}>
          {partida.games_detalhados.map((set, index) => (
            <View key={index} style={styles.setBox}>
              <Text style={styles.setLabel}>Set {index + 1}</Text>
              <Text style={styles.setGames}>
                {set.j1}-{set.j2}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.tipoPartida}>
          <Ionicons
            name={partida.tipo_partida === "torneio" ? "trophy" : "tennisball"}
            size={14}
            color="#6B7280"
          />
          <Text style={styles.tipoPartidaText}>
            {partida.tipo_partida === "torneio" ? "Torneio" : "Amistoso"}
          </Text>
        </View>

        <TouchableOpacity style={styles.verRankingButton}>
          <Text style={styles.verRankingText}>Ver Ranking</Text>
          <Ionicons name="arrow-forward" size={14} color="#7D3CFF" />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  rankingNome: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pendenteBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
  },
  pendenteText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#F59E0B",
  },
  data: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  placarContainer: {
    gap: 8,
  },
  jogadorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  jogadorInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  jogadorNome: {
    fontSize: 16,
    color: "#6B7280",
  },
  jogadorNomeVencedor: {
    fontWeight: "600",
    color: "#1F2937",
  },
  placarInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sets: {
    fontSize: 24,
    fontWeight: "600",
    color: "#9CA3AF",
  },
  setsVencedor: {
    color: "#1F2937",
  },
  pontos: {
    fontSize: 12,
    fontWeight: "600",
    color: "#27C46E",
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  gamesContainer: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 4,
  },
  setBox: {
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: "center",
  },
  setLabel: {
    fontSize: 10,
    color: "#9CA3AF",
    marginBottom: 2,
  },
  setGames: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 4,
  },
  tipoPartida: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  tipoPartidaText: {
    fontSize: 12,
    color: "#6B7280",
  },
  verRankingButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  verRankingText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#7D3CFF",
  },
});
