import React, { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  ActivityIndicator,
  Alert,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import ViewShot from "react-native-view-shot";
import * as Sharing from "expo-sharing";

const { width, height } = Dimensions.get("window");



// ✅ Interface que corresponde ao Partida do feed-partidas.tsx
interface Partida {
  id: string;
  player1_id: string;
  player1_name: string;
  player2_id: string;
  player2_name: string;
  modalidade: "simples" | "duplas";
  parceiro_id: string | null;
  parceiro_nome: string | null;
  jogador3_id: string | null;
  jogador3_nome: string | null;
  winner_id: string | null;
  winner_name: string | null;
  score: string | null;
  match_type: string;
  game_format: string;
  location: string | null;
  match_date: string;
  status: string;
  created_at: string;
  resultado_lancado_por: string | null;
  ranking_id: string | null;
  player1_avatar?: string | null;
  player2_avatar?: string | null;
  parceiro_avatar?: string | null;
  jogador3_avatar?: string | null;
}

interface ShareMatchModalProps {
  visible: boolean;
  partida: Partida | null;
  onClose: () => void;
}

const AVATARES = [
  { icon: "tennisball", color: "#6D4AFF", bg: "#F5F0FF" },
  { icon: "trophy", color: "#10B981", bg: "#ECFDF5" },
  { icon: "star", color: "#EF4444", bg: "#FEF2F2" },
  { icon: "heart", color: "#EC4899", bg: "#FDF2F8" },
  { icon: "flash", color: "#3B82F6", bg: "#EFF6FF" },
  { icon: "flame", color: "#F59E0B", bg: "#FFFBEB" },
  { icon: "rocket", color: "#8B5CF6", bg: "#FAF5FF" },
  { icon: "diamond", color: "#14B8A6", bg: "#F0FDFA" },
  { icon: "shield-checkmark", color: "#06B6D4", bg: "#ECFEFF" },
  { icon: "medal", color: "#F97316", bg: "#FFF7ED" },
  { icon: "sparkles", color: "#A855F7", bg: "#FAF5FF" },
  { icon: "planet", color: "#6366F1", bg: "#EEF2FF" },
];

function renderAvatar(url: string | null | undefined, size: number = 40) {
  if (url && url.startsWith("avatar_")) {
    const index = parseInt(url.replace("avatar_", ""));
    const avatar = AVATARES[index];
    if (avatar) {
      return (
        <View
          style={[
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: avatar.bg,
              justifyContent: "center",
              alignItems: "center",
              borderWidth: 2,
              borderColor: "#6D4AFF",
            },
          ]}
        >
          <Ionicons name={avatar.icon as any} size={size * 0.5} color={avatar.color} />
        </View>
      );
    }
  }

  if (url && (url.startsWith("http") || url.startsWith("file") || url.includes("supabase"))) {
    return (
      <Image
        source={{ uri: url }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: "#6D4AFF",
        }}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "#F3F4F6",
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 2,
        borderColor: "#6D4AFF",
      }}
    >
      <Ionicons name="person" size={size * 0.5} color="#6D4AFF" />
    </View>
  );
}

function getTipoLabel(tipo: string): string {
  const labels: Record<string, string> = {
    amistoso: "AMISTOSO",
    ranking: "RANKING",
    torneio: "TORNEIO",
  };
  return labels[tipo.toLowerCase()] || tipo.toUpperCase();
}

function getTipoIcon(tipo: string): string {
  const icons: Record<string, string> = {
    amistoso: "tennisball",
    ranking: "trophy",
    torneio: "calendar",
  };
  return icons[tipo.toLowerCase()] || "tennisball";
}

function getTipoBadgeColor(tipo: string): string {
  const colors: Record<string, string> = {
    amistoso: "#6D4AFF",
    ranking: "#10B981",
    torneio: "#F59E0B",
  };
  return colors[tipo.toLowerCase()] || "#6D4AFF";
}

function extractSetScores(scoreStr: string | null): string[] {
  if (!scoreStr) return [];
  const sets = scoreStr.split(", ");
  return sets.map((set) => {
    const scores = set.split(" ")[0].split("-");
    return Math.max(parseInt(scores[0]) || 0, parseInt(scores[1]) || 0).toString();
  });
}

export default function ShareMatchModal({
  visible,
  partida,
  onClose,
}: ShareMatchModalProps) {
  const router = useRouter();
  const whiteViewRef = useRef<any>(null);
  const transparentViewRef = useRef<any>(null);
  const [loading, setLoading] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<"white" | "transparent">("white");
  const [currentPage, setCurrentPage] = useState(0);

  if (!visible || !partida) return null;

  const handleShareToInstagram = async () => {
    try {
      setLoading(true);
      const viewRef = selectedFormat === "white" ? whiteViewRef : transparentViewRef;

      if (!viewRef.current) {
        Alert.alert("Erro", "Não foi possível capturar a imagem");
        return;
      }

      const uri = await viewRef.current.capture();
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: "Compartilhar no Stories",
      });
    } catch (error) {
      console.error("Erro ao compartilhar:", error);
      Alert.alert("Erro", "Não foi possível compartilhar a imagem");
    } finally {
      setLoading(false);
    }
  };

  // ✅ Extrair nomes e determinar vencedor/perdedor
  const vencedorId = partida.winner_id;
  const vencedorNome =
    vencedorId === partida.player1_id
      ? partida.player1_name.split(" ").slice(0, 3).join(" ")
      : partida.player2_name.split(" ").slice(0, 3).join(" ");

  const perdedorId =
    vencedorId === partida.player1_id ? partida.player2_id : partida.player1_id;
  const perdedorNome =
    perdedorId === partida.player1_id
      ? partida.player1_name.split(" ").slice(0, 3).join(" ")
      : partida.player2_name.split(" ").slice(0, 3).join(" ");

  const vencedorAvatar =
    vencedorId === partida.player1_id
      ? partida.player1_avatar
      : partida.player2_avatar;

  const perdedorAvatar =
    perdedorId === partida.player1_id
      ? partida.player1_avatar
      : partida.player2_avatar;

  const setScores = extractSetScores(partida.score);

  // ✅ Componente do Card
  const CardContent = ({ transparent = false }: { transparent?: boolean }) => (
    <View
      style={[
        styles.cardContainer,
        transparent && styles.cardContainerTransparent,
      ]}
    >
      {/* Logo +Tennis */}
      <Image
        source={
          transparent
            ? require("../assets/images/logo-tennis-branco.png")
            : require("../assets/images/logo-tennis-roxo.png")
        }
        style={styles.logoImage}
        resizeMode="contain"
      />

      {/* Badge tipo partida */}
      <View style={styles.badgeContainer}>
        <View
          style={[
            styles.badge,
            { backgroundColor: getTipoBadgeColor(partida.match_type) },
          ]}
        >
          <Ionicons
            name={getTipoIcon(partida.match_type) as any}
            size={9}
            color="#FFF"
          />
          <Text style={styles.badgeText}>{getTipoLabel(partida.match_type)}</Text>
        </View>
      </View>

      {/* Vencedor */}
      <View style={styles.playerRow}>
        <View style={styles.playerInfo}>
          {renderAvatar(vencedorAvatar, 28)}
          <Text numberOfLines={1} style={[styles.playerName, !transparent && styles.playerNameRoxo]}>
            {vencedorNome}
          </Text>
        </View>
        <View style={styles.scoresContainer}>
          {setScores.map((score, index) => (
            <View key={index} style={styles.scoreBox}>
              <Text style={styles.scoreText}>{score}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Perdedor */}
      <View style={styles.playerRow}>
        <View style={styles.playerInfo}>
          {renderAvatar(perdedorAvatar, 28)}
          <Text numberOfLines={1} style={[styles.playerName, !transparent && styles.playerNameRoxo]}>
            {perdedorNome}
          </Text>
        </View>
        <View style={styles.scoresContainer}>
          {setScores.map((_, index) => {
            const setScore = partida.score?.split(", ")[index];
            if (!setScore) return <View key={index} style={styles.scoreBoxLoser} />;
            const mainScore = setScore.split(" ")[0];
            const scores = mainScore.split("-").map(s => parseInt(s.trim()));
            const loserScore = Math.min(scores[0] || 0, scores[1] || 0);
            
            return (
              <View key={index} style={styles.scoreBoxLoser}>
                <Text style={styles.scoreTextLoser}>{loserScore}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={24} color="#6D4AFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Compartilhar Partida</Text>
          <View style={{ width: 28 }} />
        </View>

        {/* Scroll Horizontal com Cards */}
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          style={styles.scrollContainer}
          contentContainerStyle={styles.scrollContent}
          onMomentumScrollEnd={(event) => {
            const contentOffsetX = event.nativeEvent.contentOffset.x;
            const page = Math.round(contentOffsetX / (width - 32));
            setCurrentPage(page);
            setSelectedFormat(page === 0 ? "white" : "transparent");
          }}
        >
          {/* Card com Fundo Branco */}
          <View style={styles.cardWrapper}>
            <ViewShot
              ref={whiteViewRef}
              options={{ format: "png", quality: 0.9 }}
            >
              <CardContent transparent={false} />
            </ViewShot>
          </View>

          {/* Card com Fundo Transparente */}
          <View style={styles.cardWrapper}>
            {/* Fundo escuro para visualização */}
            <View style={styles.darkBackgroundContainer}>
              {/* Visualização com tag TRANSPARENTE */}
              <View style={styles.cardWithTag}>
                <View style={styles.transparentTag}>
                  <Text style={styles.transparentTagText}>TRANSPARENTE</Text>
                </View>
                <CardContent transparent={true} />
              </View>
            </View>
            
            {/* Captura sem fundo e sem tag (invisível) */}
            <View style={{ position: "absolute", opacity: 0 }}>
              <ViewShot
                ref={transparentViewRef}
                options={{ format: "png", quality: 0.9 }}
              >
                <CardContent transparent={true} />
              </ViewShot>
            </View>
          </View>
        </ScrollView>

        {/* Pagination Dots */}
        <View style={styles.paginationContainer}>
          <View style={[styles.paginationDot, currentPage === 0 && styles.paginationDotActive]} />
          <View style={[styles.paginationDot, currentPage === 1 && styles.paginationDotActive]} />
        </View>

        {/* Botão Compartilhar */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.shareButton}
            onPress={handleShareToInstagram}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="share-social" size={18} color="#FFF" />
                <Text style={styles.shareButtonText}>Compartilhar no Stories</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 30,
    paddingTop: 70,
    paddingBottom: 20,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#6D4AFF",
    flex: 1,
    textAlign: "center",
  },

  // Scroll Container
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 16,
  },
  cardWrapper: {
    width: width - 32,
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    minHeight: 400,
  },
  paginationContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#D1D5DB",
  },
  paginationDotActive: {
    backgroundColor: "#111827",
  },
  darkBackgroundContainer: {
    backgroundColor: "#2D2D2D",
    borderRadius: 12,
    padding: 16,
    justifyContent: "center",
    alignItems: "center",
    width: 320,
    height: 220,
  },
  cardWithTag: {
    position: "relative",
  },

  // Card Styles
  cardContainer: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    width: 320,
    height: 220,
  },
  cardContainerTransparent: {
    backgroundColor: "transparent",
    borderRadius: 12,
    padding: 12,
    width: 320,
    height: 220,
    position: "relative",
    borderWidth: 0,
  },

  logoImage: {
    width: 70,
    height: 35,
    alignSelf: "center",
    marginBottom: 6,
    marginTop: 8,
  },

  badgeContainer: {
    alignItems: "flex-start",
    marginBottom: 6,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
    gap: 4,
  },
  badgeText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "600",
  },

  playerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  playerInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  playerName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFF",
    flex: 1,
    marginLeft: 6,
  },
  playerNameRoxo: {
    color: "#6D4AFF",
  },

  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 5,
  },

  scoresContainer: {
    flexDirection: "row",
    gap: 4,
  },
  scoreBox: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: "#6D4AFF",
    justifyContent: "center",
    alignItems: "center",
  },
  scoreBoxLoser: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  scoreText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFF",
  },
  scoreTextLoser: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },

  // Button
  buttonContainer: {
    paddingHorizontal: 50,
    paddingBottom: 250,
    paddingTop: 30,
  },
  shareButton: {
    backgroundColor: "#6D4AFF",
    borderRadius: 24,
    paddingVertical: 15,
    paddingHorizontal: 24,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  shareButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  captureContainer: {
    position: "absolute",
    opacity: 0,
    width: 320,
    height: 220,
  },
  transparentTag: {
    position: "absolute",
    top: 12,
    left: 10,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    zIndex: 10,
  },
  transparentTagText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
});
