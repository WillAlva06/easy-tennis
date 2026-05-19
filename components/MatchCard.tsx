import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import ShareMatchModal from "./ShareMatchModal";

interface MatchCardProps {
  match: {
    id: string;
    player1_id: string;
    player1_name: string;
    player2_id: string;
    player2_name: string;
    winner_id: string | null;
    winner_name?: string;
    score: string;
    match_type: string;
    match_date: string;
    status: string;
    location?: string;
    game_format?: string;
    modalidade?: string;
    parceiro_id?: string;
    parceiro_nome?: string;
    jogador3_id?: string;
    jogador3_nome?: string;
    resultado_lancado_por?: string;
    ranking_id?: string;
  };
  userId?: string;
  onConfirm?: (match: any) => void;
  onReject?: (match: any) => void;
  onShare?: (match: any) => void;
  showActions?: boolean;
  showShareButton?: boolean;
  showHeadToHead?: boolean;
  playerAvatars?: { [key: string]: string | null };
  isProcessing?: boolean;
}

export default function MatchCard({
  match,
  userId,
  onConfirm,
  onReject,
  onShare,
  showActions = false,
  showShareButton = true,
  showHeadToHead = true,
  playerAvatars = {},
  isProcessing = false,
}: MatchCardProps) {
  const router = useRouter();
  const [shareModalVisible, setShareModalVisible] = useState(false);

  const isMinhaPartida =
    match.player1_id === userId || match.player2_id === userId;
  const isPending = match.status === "pending";
  const lancouResultado = match.resultado_lancado_por === userId;
  const isAdversario = isMinhaPartida && !lancouResultado;

  const vencedorNome = match.winner_id === match.player1_id
    ? match.player1_name
    : match.winner_id === match.player2_id
    ? match.player2_name
    : "Empate";
  const vencedorId = match.winner_id || match.player1_id;
  const perdedorNome =
    match.winner_id === match.player1_id
      ? match.player2_name
      : match.player1_name;
  const perdedorId =
    match.winner_id === match.player1_id ? match.player2_id : match.player1_id;

  // Funções auxiliares
  const getTipoBadgeColor = (tipo: string) => {
    switch (tipo) {
      case "torneio":
        return "#0b7c98ff";
      case "ranking":
        return "#880e70ff";
      default:
        return "#6D4AFF";
    }
  };

  const getTipoIcon = (tipo: string) => {
    switch (tipo) {
      case "torneio":
        return "trophy";
      case "ranking":
        return "stats-chart";
      default:
        return "people";
    }
  };

  const getTipoLabel = (tipo: string) => {
    switch (tipo) {
      case "torneio":
        return "TORNEIO";
      case "ranking":
        return "RANKING";
      default:
        return "AMISTOSO";
    }
  };

  const truncateName = (name: string): string => {
    const words = name.trim().split(" ").filter(w => w.length > 0);
    if (words.length === 0) return "";
    if (words.length === 1) return words[0];

    // Primeira inicial + máximo 2 sobrenomes
    // Exemplos: "Pablo Dos Santos Cunha" → "P. Dos Santos"
    //           "João Gabriel Pereira Saraiva" → "J. Gabriel Pereira"
    const firstInitial = words[0][0].toUpperCase() + ".";
    const remainingNames = words.slice(1, 3).join(" "); // Máximo 2 sobrenomes
    return `${firstInitial} ${remainingNames}`.trim();
  };

  // ✅ CORRIGIDO: suporta dois formatos de placar com tiebreak
  //   Novo:    "7-6 (10-8)"   → scores=[7,6], tiebreak=[10,8]
  //   Legado:  "7(10)-6(8)"   → scores=[7,6], tiebreak=[10,8]
  const parseSetScore = (setScore: string): { scores: number[], tiebreak: number[] | null } | null => {
    if (!setScore) return null;
    setScore = setScore.trim();

    let mainPart = setScore;
    let tiebreakPart: number[] | null = null;

    if (setScore.includes("Match TB:")) {
      // Formato "Match TB: 10-8"
      mainPart = setScore.replace("Match TB: ", "");
    } else if (setScore.includes(" (")) {
      // Novo formato: "7-6 (10-8)" — tiebreak separado por espaço
      mainPart = setScore.split(" (")[0];
      const tbContent = setScore.split(" (")[1]?.replace(")", "") || "";
      const tbParts = tbContent.split("-").map(Number);
      if (tbParts.length === 2 && !isNaN(tbParts[0]) && !isNaN(tbParts[1])) {
        tiebreakPart = tbParts;
      }
    } else if (setScore.includes("(")) {
      // Formato legado: "7(10)-6(8)" — tiebreak junto ao número
      // Extrair os dois valores entre parênteses
      const tbMatches = setScore.match(/\((\d+)\)/g);
      if (tbMatches && tbMatches.length === 2) {
        const tb1 = parseInt(tbMatches[0].replace(/[()]/g, ""));
        const tb2 = parseInt(tbMatches[1].replace(/[()]/g, ""));
        tiebreakPart = [tb1, tb2];
      }
      // Remover os parênteses e seus conteúdos para parsear apenas os games
      mainPart = setScore.replace(/\(\d+\)/g, "");
    }

    const parts = mainPart.split("-").map((s: string) => {
      const num = parseInt(s.trim());
      return isNaN(num) ? 0 : num;
    });

    return parts.length === 2 ? { scores: parts, tiebreak: tiebreakPart } : null;
  };

  const renderPlayerAvatar = (playerId: string) => {
    const avatarUrl = playerAvatars[playerId];

    if (avatarUrl && !avatarUrl.startsWith("avatar_")) {
      return (
        <Image
          source={{ uri: avatarUrl }}
          style={styles.playerAvatarImage}
        />
      );
    }

    return (
      <View style={styles.playerAvatarDefault}>
        <Ionicons name="person" size={12} color="#6D4AFF" />
      </View>
    );
  };

  const handleShareMatch = () => {
    setShareModalVisible(true);
  };

  const handleClickNome = (playerId: string, playerName: string) => {
    router.push(`/atleta/${playerId}` as any);
  };

  const setScores = match.score ? match.score.split(", ").filter(s => s.trim() !== "") : [];

  // ✅ Helper: dado o tiebreak [tb_player1, tb_player2], retorna o número
  //    correto para exibir no lado do vencedor ou perdedor da partida.
  //    O tiebreak armazenado segue a mesma ordem que os games (player1, player2).
  //    Para o formato legado "7(10)-6(8)", tb[0]=10 é de player1, tb[1]=8 é de player2.
  //    Para o novo formato "7-6 (10-8)", o maior valor é do vencedor do set.
  //    Usamos a ordem dos scores para determinar quem é player1/player2.
  const getTiebreakDisplay = (
    parsed: { scores: number[], tiebreak: number[] | null },
    isVencedorDaPartida: boolean,
    vencedorEhPlayer1: boolean,
    setScore: string
  ): string => {
    if (!parsed.tiebreak) return "";
    const isMatchTiebreak = setScore.includes("Match TB");
    if (isMatchTiebreak) return "";

    const [tb0, tb1] = parsed.tiebreak;

    if (setScore.includes(" (")) {
      // Novo formato: tiebreak já está ordenado como [max, min] (maior-menor)
      // O vencedor do set tem o número maior
      const vencedorGanhouSet = parsed.scores[0] > parsed.scores[1];
      const vencedorDoSetEhPlayer1 = vencedorGanhouSet;

      if (isVencedorDaPartida) {
        // Mostrar o número do vencedor da partida neste set
        const player1GanhouPartida = vencedorEhPlayer1;
        if (player1GanhouPartida === vencedorDoSetEhPlayer1) {
          return String(Math.max(tb0, tb1));
        } else {
          return String(Math.min(tb0, tb1));
        }
      } else {
        const player1GanhouPartida = vencedorEhPlayer1;
        if (player1GanhouPartida === vencedorDoSetEhPlayer1) {
          return String(Math.min(tb0, tb1));
        } else {
          return String(Math.max(tb0, tb1));
        }
      }
    } else {
      // Formato legado: tb[0] é de player1, tb[1] é de player2
      if (isVencedorDaPartida) {
        return vencedorEhPlayer1 ? String(tb0) : String(tb1);
      } else {
        return vencedorEhPlayer1 ? String(tb1) : String(tb0);
      }
    }
  };

  return (
    <>
    <View
      style={[
        styles.card,
        isMinhaPartida && styles.cardDestaque,
      ]}
    >
      {/* HEADER */}
      <View style={styles.cardHeader}>
        <View
          style={[
            styles.tipoBadge,
            { backgroundColor: getTipoBadgeColor(match.match_type) },
          ]}
        >
          <Ionicons
            name={getTipoIcon(match.match_type) as any}
            size={12}
            color="#FFF"
          />
          <Text style={styles.tipoBadgeTexto}>
            {getTipoLabel(match.match_type)}
          </Text>
        </View>

        {match.modalidade === "duplas" && (
          <View style={styles.duplasBadge}>
            <Ionicons name="people" size={12} color="#FFF" />
            <Text style={styles.tipoBadgeTexto}>DUPLAS</Text>
          </View>
        )}

        {isPending && isAdversario && (
          <View style={styles.pendingBadge}>
            <Ionicons name="time" size={12} color="#FFF" />
            <Text style={styles.pendingText}>Aguardando confirmação</Text>
          </View>
        )}

        {!isPending && match.status === "confirmed" && showShareButton && (
          (userId === match.player1_id ||
          userId === match.player2_id ||
          userId === match.parceiro_id ||
          userId === match.jogador3_id) && (
            <TouchableOpacity
              style={styles.shareButton}
              onPress={handleShareMatch}
            >
              <Ionicons name="share-social" size={12} color="#FFF" />
              <Text style={styles.shareButtonText}>Compartilhar</Text>
            </TouchableOpacity>
          )
        )}
      </View>

      {/* SCORE CONTAINER */}
      <View style={styles.scoreContainer}>
        {/* Vencedor - Linha 1 */}
        <View style={styles.scoreRow}>
          <View style={styles.playerNameContainer}>
            {renderPlayerAvatar(vencedorId)}
            <TouchableOpacity onPress={() => handleClickNome(vencedorId, vencedorNome)}>
              <Text style={styles.playerNameVencedor}>
                {truncateName(vencedorNome)}
              </Text>
            </TouchableOpacity>
          </View>
          {match.modalidade !== "duplas" && (
            <View style={styles.scoreBoxes}>
              {setScores.map((setScore, index) => {
                const parsed = parseSetScore(setScore);
                if (!parsed) return null;

                const vencedorEhPlayer1 = match.winner_id === match.player1_id;
                const vencedorGanhouSet = parsed.scores[0] > parsed.scores[1];
                const wonThisSet = vencedorEhPlayer1 ? vencedorGanhouSet : !vencedorGanhouSet;

                const displayScore = vencedorEhPlayer1 ? parsed.scores[0] : parsed.scores[1];
                const tiebreakNumber = getTiebreakDisplay(parsed, true, vencedorEhPlayer1, setScore);

                return (
                  <View
                    key={index}
                    style={[
                      styles.scoreBox,
                      wonThisSet && styles.scoreBoxVencedor,
                    ]}
                  >
                    <View style={styles.scoreInnerContainer}>
                      <Text style={styles.scoreText}>{displayScore}</Text>
                      {tiebreakNumber ? <Text style={styles.tiebreakText}>{tiebreakNumber}</Text> : null}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Parceiro (se duplas) - Linha 1.5 */}
        {match.modalidade === "duplas" && match.parceiro_id && match.parceiro_nome && (
          <View style={styles.scoreRow}>
            <View style={styles.playerNameContainer}>
              {renderPlayerAvatar(match.parceiro_id)}
              <TouchableOpacity onPress={() => handleClickNome(match.parceiro_id!, match.parceiro_nome || "")}>
                <Text style={styles.playerNameVencedor}>
                  {truncateName(match.parceiro_nome)}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.scoreBoxes}>
              {setScores.map((setScore, index) => {
                const parsed = parseSetScore(setScore);
                if (!parsed) return null;

                const vencedorEhPlayer1 = match.winner_id === match.player1_id;
                const vencedorGanhouSet = parsed.scores[0] > parsed.scores[1];
                const wonThisSet = vencedorEhPlayer1 ? vencedorGanhouSet : !vencedorGanhouSet;

                const displayScore = vencedorEhPlayer1 ? parsed.scores[0] : parsed.scores[1];
                const tiebreakNumber = getTiebreakDisplay(parsed, true, vencedorEhPlayer1, setScore);

                return (
                  <View
                    key={index}
                    style={[
                      styles.scoreBox,
                      wonThisSet && styles.scoreBoxVencedor,
                    ]}
                  >
                    <View style={styles.scoreInnerContainer}>
                      <Text style={styles.scoreText}>{displayScore}</Text>
                      {tiebreakNumber ? <Text style={styles.tiebreakText}>{tiebreakNumber}</Text> : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Divider */}
        <View style={styles.divider} />

        {/* Perdedor - Linha 2 */}
        <View style={styles.scoreRow}>
          <View style={styles.playerNameContainer}>
            {renderPlayerAvatar(perdedorId)}
            <TouchableOpacity onPress={() => handleClickNome(perdedorId, perdedorNome)}>
              <Text style={styles.playerName}>
                {truncateName(perdedorNome)}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={styles.scoreBoxes}>
            {setScores.map((setScore, index) => {
              const parsed = parseSetScore(setScore);
              if (!parsed) return null;

              const vencedorEhPlayer1 = match.winner_id === match.player1_id;
              const perdedorGanhouSet = parsed.scores[1] > parsed.scores[0];
              const wonThisSet = vencedorEhPlayer1 ? perdedorGanhouSet : !perdedorGanhouSet;

              const displayScore = vencedorEhPlayer1 ? parsed.scores[1] : parsed.scores[0];
              const tiebreakNumber = getTiebreakDisplay(parsed, false, vencedorEhPlayer1, setScore);

              return (
                <View
                  key={index}
                  style={[
                    styles.scoreBox,
                    wonThisSet && styles.scoreBoxVencedor,
                  ]}
                >
                  <View style={styles.scoreInnerContainer}>
                    <Text style={styles.scoreText}>{displayScore}</Text>
                    {tiebreakNumber ? <Text style={styles.tiebreakText}>{tiebreakNumber}</Text> : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Jogador 3 (se duplas) - Linha 2.5 */}
        {match.modalidade === "duplas" && match.jogador3_id && match.jogador3_nome && (
          <View style={styles.scoreRow}>
            <View style={styles.playerNameContainer}>
              {renderPlayerAvatar(match.jogador3_id)}
              <TouchableOpacity onPress={() => handleClickNome(match.jogador3_id!, match.jogador3_nome || "")}>
                <Text style={styles.playerName}>
                  {truncateName(match.jogador3_nome)}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* BOTÃO "VER CONFRONTO DIRETO" */}
      {match.modalidade !== "duplas" && showHeadToHead && (
        <TouchableOpacity
          style={styles.headToHeadButton}
          onPress={() => router.push(`/head-to-head?player1=${vencedorId}&player2=${perdedorId}&ranking=${match.ranking_id}` as any)}
        >
          <Text style={styles.headToHeadText}>Ver confronto direto</Text>
        </TouchableOpacity>
      )}

      {/* BOTÕES DE AÇÃO */}
      {isAdversario && showActions && (
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[styles.recusarButton, isProcessing && styles.buttonDisabled]}
            onPress={() => onReject && onReject(match)}
            disabled={isProcessing}
          >
            <Ionicons name="close" size={16} color="#DC2626" />
            <Text style={styles.recusarButtonText}>Recusar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.confirmarButton, isProcessing && styles.buttonDisabled]}
            onPress={() => onConfirm && onConfirm(match)}
            disabled={isProcessing}
          >
            <Ionicons name="checkmark" size={16} color="#FFF" />
            <Text style={styles.confirmarButtonText}>Confirmar</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* INFO FOOTER */}
      <View style={styles.infoContainer}>
        <View style={styles.infoItem}>
          <Ionicons name="calendar" size={12} color="#9CA3AF" />
          <Text style={styles.infoTexto}>
            {new Date(match.match_date).toLocaleDateString("pt-BR")}
          </Text>
        </View>
        {match.location ? (
          <View style={styles.infoItem}>
            <Ionicons name="location" size={12} color="#9CA3AF" />
            <Text style={styles.infoTexto}>{match.location}</Text>
          </View>
        ) : null}
      </View>
    </View>

    {/* Modal de Compartilhamento */}
    <ShareMatchModal
      visible={shareModalVisible}
      partida={{
        id: match.id,
        player1_id: match.player1_id,
        player1_name: match.player1_name,
        player2_id: match.player2_id,
        player2_name: match.player2_name,
        modalidade: (match.modalidade as "simples" | "duplas") || "simples",
        parceiro_id: match.parceiro_id || null,
        parceiro_nome: match.parceiro_nome || null,
        jogador3_id: match.jogador3_id || null,
        jogador3_nome: match.jogador3_nome || null,
        winner_id: match.winner_id,
        winner_name: vencedorNome,
        score: match.score,
        match_type: match.match_type,
        game_format: match.game_format || "",
        location: match.location || null,
        match_date: match.match_date,
        status: match.status,
        created_at: match.match_date,
        resultado_lancado_por: match.resultado_lancado_por || null,
        ranking_id: match.ranking_id || null,
        player1_avatar: playerAvatars[match.player1_id] || null,
        player2_avatar: playerAvatars[match.player2_id] || null,
        parceiro_avatar: match.parceiro_id ? (playerAvatars[match.parceiro_id] || null) : null,
        jogador3_avatar: match.jogador3_id ? (playerAvatars[match.jogador3_id] || null) : null,
      }}
      onClose={() => setShareModalVisible(false)}
    />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderLeftWidth: 4,
    borderLeftColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardDestaque: {
    borderLeftColor: "#6D4AFF",
    backgroundColor: "#ffffff",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  tipoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 24,
  },
  tipoBadgeTexto: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
  },
  duplasBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 24,
    backgroundColor: "#EC4899",
  },
  pendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: "#c24309",
    marginLeft: "auto",
  },
  pendingText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
  },
  shareButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 24,
    backgroundColor: "#6D4AFF",
    marginLeft: "auto",
  },
  shareButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFF",
  },
  scoreContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: "#ffffff",
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  playerNameContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  playerAvatarImage: {
    width: 24,
    height: 24,
    borderRadius: 12,
    resizeMode: "cover",
  },
  playerAvatarDefault: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F0F0F0",
  },
  playerName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    maxWidth: 200,
  },
  playerNameVencedor: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6D4AFF",
    maxWidth: 200,
  },
  scoreBoxes: {
    flexDirection: "row",
    gap: 6,
  },
  scoreBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "visible",
  },
  scoreBoxVencedor: {
    backgroundColor: "#9c84ff",
    borderColor: "#9c84ff",
  },
  scoreInnerContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
  },
  scoreText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    lineHeight: 18,
  },
  tiebreakText: {
    fontSize: 8,
    fontWeight: "600",
    color: "#111827",
    marginLeft: 0.5,
    marginTop: -1,
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 2,
  },
  headToHeadButton: {
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: "#efedf8",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  headToHeadText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6D4AFF",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  recusarButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FEE2E2",
  },
  recusarButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#DC2626",
  },
  confirmarButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: "#6D4AFF",
  },
  confirmarButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFF",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  infoContainer: {
    flexDirection: "row",
    gap: 12,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  infoTexto: {
    fontSize: 11,
    color: "#9CA3AF",
  },
});
