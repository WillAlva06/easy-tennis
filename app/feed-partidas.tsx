import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../components/AppHeader";
import BottomTabBar from "../components/BottomTabBar";
import { useAuth } from "../context/AuthContext";
import { usePlano } from "../hooks/usePlano";
import { supabase } from "../lib/supabase";

interface Partida {
  id: string;
  player1_id: string;
  player1_name: string;
  player2_id: string;
  player2_name: string;
  winner_id: string | null;
  winner_name: string | null;
  score: string | null;
  match_type: string;
  game_format: string;
  location: string | null;
  match_date: string;
  status: string;
  created_at: string;
  resultado_lancado_por?: string | null;
}

export default function FeedPartidasScreen() {
  const { user } = useAuth();
  const { isPremium } = usePlano();
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filtro, setFiltro] = useState<"todas" | "minhas" | "cidade">("todas");
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadPartidas();
  }, [filtro]);

  async function loadPartidas() {
    try {
      setLoading(true);

      // 1. Buscar partidas de amistoso (matches)
      let queryAmistoso = supabase
        .from("matches")
        .select(`
          *,
          resultado_lancado_por
        `)
        .in("status", ["pending", "confirmed"])
        .order("created_at", { ascending: false })
        .limit(100);

      if (filtro === "minhas") {
        queryAmistoso = queryAmistoso.or(`player1_id.eq.${user?.id},player2_id.eq.${user?.id}`);
      }

      const { data: amistosoData } = await queryAmistoso;

      // 2. Buscar partidas de torneio (partidas_torneio)
      let queryTorneio = supabase
        .from("partidas_torneio")
        .select(`
          id,
          torneio_id,
          player1_id,
          player1_name,
          player2_id,
          player2_name,
          placar,
          vencedor_id,
          status,
          data_hora,
          resultado_confirmado,
          resultado_lancado_por,
          created_at,
          categoria,
          fase
        `)
        .not("player1_id", "is", null)
        .not("player2_id", "is", null)
        .in("status", ["pendente", "finalizada"])
        .order("created_at", { ascending: false })
        .limit(100);

      if (filtro === "minhas") {
        queryTorneio = queryTorneio.or(`player1_id.eq.${user?.id},player2_id.eq.${user?.id}`);
      }

      const { data: torneioData } = await queryTorneio;

      if (torneioData && torneioData.length > 0) {
      }

      // 3. Padronizar e mesclar
      const partidasAmistoso = (amistosoData || []).map((p: any) => ({
        id: p.id,
        player1_id: p.player1_id,
        player1_name: p.player1_name,
        player2_id: p.player2_id,
        player2_name: p.player2_name,
        winner_id: p.winner_id,
        winner_name: p.winner_name,
        score: p.score,
        match_type: p.match_type || "amistoso",
        game_format: p.game_format,
        location: p.location,
        match_date: p.match_date,
        status: p.status,
        created_at: p.created_at,
        resultado_lancado_por: p.resultado_lancado_por, // ✅ ADICIONADO
      }));

      const partidasTorneio = (torneioData || []).map((p: any) => {
        // Determinar nome do vencedor
        const winnerName = p.vencedor_id === p.player1_id 
          ? p.player1_name 
          : p.vencedor_id === p.player2_id 
            ? p.player2_name 
            : null;

        return {
          id: p.id,
          player1_id: p.player1_id,
          player1_name: p.player1_name,
          player2_id: p.player2_id,
          player2_name: p.player2_name,
          winner_id: p.vencedor_id,
          winner_name: winnerName,
          score: p.placar,
          match_type: "torneio",
          game_format: p.categoria?.replace(/_/g, " ") + " - " + p.fase,
          location: null,
          match_date: p.data_hora,
          status: p.resultado_confirmado ? "confirmed" : "pending",
          created_at: p.created_at,
          resultado_lancado_por: p.resultado_lancado_por,
        };
      });

      // 4. Mesclar e ordenar por data
      const todasPartidas = [...partidasAmistoso, ...partidasTorneio]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setPartidas(todasPartidas);
    } catch (err) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function onRefresh() {
    setRefreshing(true);
    loadPartidas();
  }

  async function confirmarPartida(partida: Partida) {
    if (!user?.id || processingIds.has(partida.id)) return;

    // Verificar se é o adversário (quem NÃO lançou o resultado)
    const isMinhaPartida = partida.player1_id === user.id || partida.player2_id === user.id;
    const lancouResultado = partida.resultado_lancado_por === user.id;
    
    if (!isMinhaPartida) {
      Alert.alert("Atenção", "Esta não é sua partida.");
      return;
    }
    
    if (lancouResultado) {
      Alert.alert("Atenção", "Aguarde a confirmação do adversário.");
      return;
    }

    setProcessingIds((prev) => new Set(prev).add(partida.id));

    try {

      // ✅ Se for partida de torneio, confirmar na tabela partidas_torneio
      if (partida.match_type === "torneio") {
        // 1. Buscar dados completos da partida
        const { data: partidaCompleta, error: fetchError } = await supabase
          .from("partidas_torneio")
          .select("*")
          .eq("id", partida.id)
          .single();

        if (fetchError || !partidaCompleta) {
          Alert.alert("Erro", "Não foi possível confirmar a partida.");
          return;
        }

        // 2. Confirmar resultado
        const { error: updateError } = await supabase
          .from("partidas_torneio")
          .update({ resultado_confirmado: true })
          .eq("id", partida.id);

        if (updateError) {
          Alert.alert("Erro", "Não foi possível confirmar a partida.");
          return;
        }

        // 3. Avançar vencedor para próxima fase (se houver)

        if (partidaCompleta.proxima_partida_id && partidaCompleta.vencedor_id) {
          const campoId = (partidaCompleta.vencedor_vai_para === "player1" || partidaCompleta.vencedor_vai_para === "jogador1") ? "player1_id" : "player2_id";
          const campoNome = (partidaCompleta.vencedor_vai_para === "player1" || partidaCompleta.vencedor_vai_para === "jogador1") ? "player1_name" : "player2_name";
          const nomeVencedor = partidaCompleta.vencedor_id === partidaCompleta.player1_id 
            ? partidaCompleta.player1_name 
            : partidaCompleta.player2_name;

          // Usar função RPC para ignorar RLS
          const posicao = (partidaCompleta.vencedor_vai_para === "player1" || partidaCompleta.vencedor_vai_para === "jogador1") ? "player1" : "player2";
          
          const { error: avancoError } = await supabase.rpc('avancar_vencedor', {
            p_proxima_partida_id: partidaCompleta.proxima_partida_id,
            p_vencedor_id: partidaCompleta.vencedor_id,
            p_vencedor_nome: nomeVencedor,
            p_posicao: posicao
          });

          if (avancoError) {
          } else {
          }
        } else {
        }

        // 4. Criar notificação para quem lançou o resultado
        if (partidaCompleta.resultado_lancado_por) {
          const meuNome = user?.id === partidaCompleta.player1_id 
            ? partidaCompleta.player1_name 
            : partidaCompleta.player2_name;
          
          await supabase.from("notificacoes").insert({
            user_id: partidaCompleta.resultado_lancado_por,
            tipo: "partida_confirmada",
            titulo: "Resultado Confirmado!",
            mensagem: `${meuNome} confirmou o resultado da partida de torneio!`,
            data: {
              partida_id: partida.id
            },
            lida: false
          });
        }

        // 5. Creditar XP e ELO para ambos os jogadores
        const vencedorId = partidaCompleta.vencedor_id;
        const perdedorId = vencedorId === partidaCompleta.player1_id 
          ? partidaCompleta.player2_id 
          : partidaCompleta.player1_id;

        // Buscar planos dos jogadores
        const { data: vencedorProfile } = await supabase
          .from('profiles')
          .select('plan')
          .eq('id', vencedorId)
          .single();
        
        const { data: perdedorProfile } = await supabase
          .from('profiles')
          .select('plan')
          .eq('id', perdedorId)
          .single();

        const vencedorPremium = vencedorProfile?.plan === 'premium';
        const perdedorPremium = perdedorProfile?.plan === 'premium';

        // XP para torneios: Free 20/5, Premium 30/8
        const xpVitoria = vencedorPremium ? 30 : 20;
        const xpDerrota = perdedorPremium ? 8 : 5;

        // Creditar XP para vencedor
        await supabase.rpc('adicionar_xp', {
          p_user_id: vencedorId,
          p_quantidade: xpVitoria,
          p_origem: 'torneio_vitoria'
        });

        // Creditar XP para perdedor
        await supabase.rpc('adicionar_xp', {
          p_user_id: perdedorId,
          p_quantidade: xpDerrota,
          p_origem: 'torneio_participacao'
        });

        // ELO para torneios: vencedor +30, perdedor -15
        const eloVitoria = 30;
        const eloDerrota = -15;

        // Atualizar ELO do vencedor
        await supabase.rpc('atualizar_elo', {
          p_user_id: vencedorId,
          p_delta: eloVitoria
        });

        // Atualizar ELO do perdedor
        await supabase.rpc('atualizar_elo', {
          p_user_id: perdedorId,
          p_delta: eloDerrota
        });

        
        // Determinar se é vitória ou derrota para o usuário atual
        const euSouVencedor = user?.id === vencedorId;
        const meuXp = euSouVencedor ? xpVitoria : xpDerrota;
        const meuElo = euSouVencedor ? eloVitoria : eloDerrota;
        const eloSinal = meuElo > 0 ? '+' : '';
        
        await loadPartidas();
        Alert.alert(
          "Confirmado!", 
          `Partida de torneio confirmada com sucesso! 🎾\n\n🏆 Você ganhou +${meuXp} XP\n📈 ELO ${eloSinal}${meuElo}`
        );
        return;
      }

      // ✅ Se for partida de ranking, confirmar na tabela ranking_partidas
      if (partida.match_type === "ranking") {
        // Buscar partida no ranking_partidas
        const { data: rankingPartida } = await supabase
          .from("ranking_partidas")
          .select("id")
          .eq("jogador1_id", partida.player1_id)
          .eq("jogador2_id", partida.player2_id)
          .eq("status", "pending")
          .order("data_partida", { ascending: false })
          .limit(1)
          .single();

        if (rankingPartida) {
          // Confirmar partida de ranking (credita pontos automaticamente)
          await supabase.rpc("confirmar_partida_ranking", {
            p_partida_id: rankingPartida.id,
            p_user_id: user.id,
          });
        }
      }

      // 1. Atualizar status (apenas para amistosos)
      const { error: updateError } = await supabase
        .from("matches")
        .update({ status: "confirmed" })
        .eq("id", partida.id);

      if (updateError) {
        Alert.alert("Erro", "Não foi possível confirmar a partida.");
        return;
      }


 

      Alert.alert("Confirmado!", "Partida confirmada com sucesso! 🎾");
    } catch (error) {
      Alert.alert("Erro", "Não foi possível confirmar a partida.");
    } finally {
      setProcessingIds((prev) => {
        const newSet = new Set(prev);
        newSet.delete(partida.id);
        return newSet;
      });
    }
  }

  async function recusarPartida(partida: Partida) {
    if (!user?.id || processingIds.has(partida.id)) return;

    const isMinhaPartida = partida.player1_id === user.id || partida.player2_id === user.id;
    const lancouResultado = partida.resultado_lancado_por === user.id;
    
    if (!isMinhaPartida) {
      Alert.alert("Atenção", "Esta não é sua partida.");
      return;
    }
    
    if (lancouResultado) {
      Alert.alert("Atenção", "Você não pode recusar o resultado que você mesmo lançou.");
      return;
    }

    Alert.alert(
      "Recusar Resultado",
      "Tem certeza que deseja recusar este resultado?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Recusar",
          style: "destructive",
          onPress: async () => {
            setProcessingIds((prev) => new Set(prev).add(partida.id));

            try {

              // Se for torneio, marcar como contestado em vez de deletar
              if (partida.match_type === "torneio") {
                const { error } = await supabase
                  .from("partidas_torneio")
                  .update({ 
                    resultado_contestado: true,
                    motivo_contestacao: "Resultado recusado pelo adversário"
                  })
                  .eq("id", partida.id);

                if (error) {
                  Alert.alert("Erro", "Não foi possível recusar a partida.");
                  return;
                }

                // Criar notificação para quem lançou o resultado
                if (partida.resultado_lancado_por) {
                  const meuNome = user?.id === partida.player1_id 
                    ? partida.player1_name 
                    : partida.player2_name;
                  
                  await supabase.from("notificacoes").insert({
                    user_id: partida.resultado_lancado_por,
                    tipo: "partida_contestada",
                    titulo: "Resultado Contestado!",
                    mensagem: `${meuNome} contestou o resultado da partida de torneio. O organizador foi notificado.`,
                    data: {
                      partida_id: partida.id
                    },
                    lida: false
                  });
                }

                await loadPartidas();
                Alert.alert("Recusado", "Resultado contestado. O organizador será notificado.");
                return;
              }

              // Para amistosos, deletar
              const { error } = await supabase
                .from("matches")
                .delete()
                .eq("id", partida.id);

              if (error) {
                Alert.alert("Erro", "Não foi possível recusar a partida.");
                return;
              }

              await loadPartidas();
              Alert.alert("Recusado", "Resultado recusado.");
            } catch (error) {
            } finally {
              setProcessingIds((prev) => {
                const newSet = new Set(prev);
                newSet.delete(partida.id);
                return newSet;
              });
            }     // 2. Distribuir XP
      const vencedorId = partida.winner_id;
      const perdedorId =
        partida.player1_id === vencedorId
          ? partida.player2_id
          : partida.player1_id;

      // Calcular XP baseado no tipo de partida
      let xpVitoria = 15; // Padrão: amistoso
      const xpDerrota = 5; // Sempre 5

      if (partida.match_type === "ranking") {
        xpVitoria = 25;
      } else if (partida.match_type === "torneio") {
        xpVitoria = 35;
      }


      // 3. Recarregar lista
      await loadPartidas();
          },
        },
      ]
    );
  }

  function getTipoBadgeColor(tipo: string) {
    switch (tipo) {
      case "torneio":
        return "#0b7c98ff";
      case "ranking":
        return "#880e70ff";
      default:
        return "#6341eeff";
    }
  }

  function getTipoLabel(tipo: string) {
    switch (tipo) {
      case "torneio":
        return "Torneio";
      case "ranking":
        return "Ranking";
      default:
        return "Amistoso";
    }
  }

  function getTipoIcon(tipo: string) {
    switch (tipo) {
      case "torneio":
        return "medal";
      case "ranking":
        return "podium";
      default:
        return "tennisball";
    }
  }

  function handleClickNome(playerId: string, playerName: string) {
    if (!isPremium) {
      Alert.alert(
        "Recurso Premium",
        `Visualizar perfil de ${playerName} é um recurso exclusivo para usuários Premium.`,
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Assinar Premium",
            onPress: () => router.push("/upgrade-premium"),
          },
        ]
      );
      return;
    }

    router.push(`/atleta/${playerId}` as any);
  }

  function renderPartida({ item }: { item: Partida }) {
    const isMinhaPartida =
      item.player1_id === user?.id || item.player2_id === user?.id;
    const isPending = item.status === "pending";
    
    // Verificar quem lançou o resultado (torneios, amistosos, rankings)
    const lancouResultado = item.resultado_lancado_por === user?.id;
    
    // Apenas o adversário que NÃO lançou pode confirmar
    const isAdversario = isMinhaPartida && !lancouResultado;
    
    const isProcessing = processingIds.has(item.id);

    const vencedorNome = item.winner_name || "Empate";
    const vencedorId = item.winner_id || item.player1_id;
    const perdedorNome =
      item.winner_id === item.player1_id
        ? item.player2_name
        : item.player1_name;
    const perdedorId =
      item.winner_id === item.player1_id ? item.player2_id : item.player1_id;

    // Placar sempre no formato vencedor-perdedor
    let placarExibido = item.score || "W.O.";
    
    // Se vencedor é player2, inverter placar (banco está em formato player1-player2)
    if ((item.match_type === "torneio" || item.match_type === "ranking") && item.winner_id === item.player2_id && item.score) {
      placarExibido = item.score
        .split(", ")
        .map(set => {
          // Verifica se tem tiebreak
          const tiebreakMatch = set.match(/^(\d+)-(\d+) \((\d+)-(\d+)\)$/);
          if (tiebreakMatch) {
            return `${tiebreakMatch[2]}-${tiebreakMatch[1]} (${tiebreakMatch[4]}-${tiebreakMatch[3]})`;
          }
          // Verifica se é match tiebreak
          if (set.startsWith("Match TB:")) {
            const scores = set.replace("Match TB: ", "").split("-");
            return `Match TB: ${scores[1]}-${scores[0]}`;
          }
          // Set normal
          const [score1, score2] = set.split("-");
          return `${score2}-${score1}`;
        })
        .join(", ");
    }

    return (
      <View style={[styles.card, isMinhaPartida && styles.cardDestaque]}>
        {/* Header: Badge de Tipo + Tag Pending */}
        <View style={styles.cardHeader}>
          {/* Badge de Tipo */}
          <View
            style={[
              styles.tipoBadge,
              { backgroundColor: getTipoBadgeColor(item.match_type) },
            ]}
          >
            <Ionicons
              name={getTipoIcon(item.match_type) as any}
              size={10}
              color="#FFF"
            />
            <Text style={styles.tipoBadgeTexto}>
              {getTipoLabel(item.match_type)}
            </Text>
          </View>


          {/* Tag Aguardando Confirmação (canto superior direito) */}
          {isPending && (
            <View style={styles.pendingBadge}>
              <Ionicons name="time-outline" size={10} color="#ffffffff" />
              <Text style={styles.pendingText}>Aguardando confirmação</Text>
            </View>
          )}
        </View>

        {/* Frase Principal */}
        <View style={styles.fraseContainer}>
          <TouchableOpacity
            onPress={() => handleClickNome(vencedorId, vencedorNome)}
            activeOpacity={0.7}
          >
            <Text style={styles.nomeVencedor}>{vencedorNome}</Text>
          </TouchableOpacity>

          <Text style={styles.textoVenceu}> venceu </Text>

          <TouchableOpacity
            onPress={() => handleClickNome(perdedorId, perdedorNome)}
            activeOpacity={0.7}
          >
            <Text style={styles.nomePerdedor}>{perdedorNome}</Text>
          </TouchableOpacity>

          <Text style={styles.textoPor}> por </Text>

          <Text style={styles.placar}>{placarExibido}</Text>
        </View>

        {/* Botões de Confirmação */}
        {isPending && isAdversario && (
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.recusarButton, isProcessing && styles.buttonDisabled]}
              onPress={() => recusarPartida(item)}
              disabled={isProcessing}
            >
              <Ionicons name="close-circle-outline" size={18} color="#DC2626" />
              <Text style={styles.recusarButtonText}>Recusar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.confirmarButton,
                isProcessing && styles.buttonDisabled,
              ]}
              onPress={() => confirmarPartida(item)}
              disabled={isProcessing}
            >
              <Ionicons name="checkmark-circle-outline" size={18} color="#FFF" />
              <Text style={styles.confirmarButtonText}>Confirmar</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Botão Head-to-Head */}
        {!isPending && (
          <TouchableOpacity
            style={styles.headToHeadButton}
            onPress={() => {
              router.push(
                `/head-to-head?player1=${item.player1_id}&player2=${item.player2_id}` as any
              );
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="stats-chart" size={14} color="#6D4AFF" />
            <Text style={styles.headToHeadText}>Ver confronto direto</Text>
          </TouchableOpacity>
        )}

        {/* Informações Adicionais */}
        <View style={styles.infoContainer}>
          <View style={styles.infoItem}>
            <Ionicons name="calendar-outline" size={12} color="#9CA3AF" />
            <Text style={styles.infoTexto}>
              {new Date(item.match_date).toLocaleDateString("pt-BR")}
            </Text>
          </View>

          {item.location && (
            <View style={styles.infoItem}>
              <Ionicons name="location-outline" size={12} color="#9CA3AF" />
              <Text style={styles.infoTexto}>{item.location}</Text>
            </View>
          )}

          <View style={styles.infoItem}>
            <Ionicons name="tennisball-outline" size={12} color="#9CA3AF" />
            <Text style={styles.infoTexto}>
              {item.game_format.replace("melhor_de_3", "Melhor de 3 sets").replace("melhor_de_5", "Melhor de 5 sets").replace("melhor_de_1", "Melhor de 1 set").replace("set_unico", "Set único")}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Feed de Partidas" showBack={true} />

      {/* Filtros */}
      <View style={styles.filtrosContainer}>
        <TouchableOpacity
          style={[styles.filtroButton, filtro === "todas" && styles.filtroAtivo]}
          onPress={() => setFiltro("todas")}
        >
          <Text
            style={[
              styles.filtroTexto,
              filtro === "todas" && styles.filtroTextoAtivo,
            ]}
          >
            Todas
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filtroButton, filtro === "minhas" && styles.filtroAtivo]}
          onPress={() => setFiltro("minhas")}
        >
          <Text
            style={[
              styles.filtroTexto,
              filtro === "minhas" && styles.filtroTextoAtivo,
            ]}
          >
            Minhas
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filtroButton, filtro === "cidade" && styles.filtroAtivo]}
          onPress={() => setFiltro("cidade")}
        >
          <Text
            style={[
              styles.filtroTexto,
              filtro === "cidade" && styles.filtroTextoAtivo,
            ]}
          >
            Cidade
          </Text>
        </TouchableOpacity>
      </View>

      {/* Lista */}
      <FlatList
        data={partidas}
        renderItem={renderPartida}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="tennisball-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyText}>Nenhuma partida encontrada</Text>
          </View>
        }
      />

      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#faf9fbff",
  },
  filtrosContainer: {
    flexDirection: "row",
    padding: 12,
    gap: 8,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  filtroButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  filtroAtivo: {
    backgroundColor: "#6D4AFF",
  },
  filtroTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  filtroTextoAtivo: {
    color: "#FFF",
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardDestaque: {
    borderLeftWidth: 3,
    borderLeftColor: "#6D4AFF",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  tipoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tipoBadgeTexto: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  pendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#e56b33ff",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pendingText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#ffffffff",
  },
  fraseContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginBottom: 12,
  },
  nomeVencedor: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  textoVenceu: {
    fontSize: 15,
    color: "#6B7280",
  },
  nomePerdedor: {
    fontSize: 16,
    fontWeight: "600",
    color: "#494a4dff",
  },
  textoPor: {
    fontSize: 15,
    color: "#6B7280",
  },
  placar: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  confirmarButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#10B981",
    paddingVertical: 10,
    borderRadius: 8,
  },
  confirmarButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  recusarButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#FEE2E2",
    paddingVertical: 10,
    borderRadius: 8,
  },
  recusarButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#DC2626",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  headToHeadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#f1f1f1ff",
    borderRadius: 24,
    marginBottom: 20,
  },
  headToHeadText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  infoContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  infoTexto: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 16,
  },
});
