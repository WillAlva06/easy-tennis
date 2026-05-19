import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import AppHeader from "../../components/AppHeader";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { useAuth } from "../../context/AuthContext";
import { useAmistosos } from "../../hooks/useAmistosos";
import { usePlano } from "../../hooks/usePlano";
import { supabase } from "../../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

interface Amistoso {
  id: string;
  creator_id: string;
  data: string;
  local: string;
  categorias: string[];
  tipo_quadra: string;
  descricao: string;
  status: string;
  creator_name: string;
  creator_category: string;
  creator_telefone: string | null;
  created_at: string;
}

export default function AmistososScreen() {
  const { user } = useAuth();
  const { isPremium } = usePlano();
  const {
    amistososMes,
    podeEnviar,
    limiteAtingido,
    amistososRestantes,
    incrementarAmistoso,
  } = useAmistosos();

  const [amistosos, setAmistosos] = useState<Amistoso[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  useEffect(() => {
    loadAmistosos();
  }, []);

  async function loadAmistosos() {
    try {
      const agora = new Date().toISOString();

      // Buscar categoria do usuário
      const { data: profile } = await supabase
        .from("profiles")
        .select("categoria")
        .eq("id", user?.id)
        .single();

      const minhaCategoria = profile?.categoria;

      const { data, error } = await supabase
        .from("amistosos")
        .select(`
          *,
          profiles!amistosos_creator_id_fkey (
            name,
            categoria,
            telefone
          )
        `)
        .in("status", ["aberto", "aceito"]) // Mostrar abertos e aceitos
        .gte("data", agora) // Apenas convites futuros
        .order("data", { ascending: true });

      if (error) {
        return;
      }

      const formatted = data.map((a: any) => ({
        id: a.id,
        creator_id: a.creator_id,
        data: a.data,
        local: a.local,
        categorias: a.categorias,
        tipo_quadra: a.tipo_quadra,
        descricao: a.descricao,
        status: a.status,
        creator_name: a.profiles?.name || "Usuário",
        creator_category: a.profiles?.categoria || "Sem categoria",
        creator_telefone: a.profiles?.telefone || null,
        created_at: a.created_at,
      }));

      // ✅ Filtrar: Mostrar apenas convites onde:
      // 1. Eu criei (meus convites)
      // 2. OU minha categoria está na lista de categorias aceitas
      const filtered = formatted.filter((a: Amistoso) => {
        // Se é meu convite, sempre mostrar
        if (a.creator_id === user?.id) return true;
        
        // Se não tenho categoria, não mostrar convites de outros
        if (!minhaCategoria) return false;
        
        // Mostrar se minha categoria está na lista de categorias aceitas
        return a.categorias.includes(minhaCategoria);
      });

      setAmistosos(filtered);
    } catch (err) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    loadAmistosos();
  }

  async function handleCancelar(amistoso: Amistoso) {
    if (!user?.id) return;

    Alert.alert(
      "Cancelar Convite",
      "Tem certeza que deseja cancelar este convite?",
      [
        { text: "Não", style: "cancel" },
        {
          text: "Sim, cancelar",
          style: "destructive",
          onPress: async () => {
            const { error } = await supabase
              .from("amistosos")
              .delete()
              .eq("id", amistoso.id);

            if (error) {
              Alert.alert("Erro", "Não foi possível cancelar o convite.");
              return;
            }

            // Remover da lista imediatamente
            setAmistosos(prev => prev.filter(a => a.id !== amistoso.id));
            Alert.alert("Sucesso", "Convite cancelado!");
          },
        },
      ]
    );
  }

  function handleEditar(amistoso: Amistoso) {
    // Navegar para tela de edição (criar depois)
    Alert.alert(
      "Editar Convite",
      "Deseja editar este convite?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Editar",
          onPress: () => {
            // TODO: Criar tela de edição
            router.push(`/editar-amistoso?id=${amistoso.id}` as any);
          },
        },
      ]
    );
  }

  async function handleAceitar(amistoso: Amistoso) {
    if (!user?.id) return;

    // ⭐ VERIFICAR LIMITE ANTES DE ACEITAR
    if (!podeEnviar) {
      setShowUpgradeModal(true);
      return;
    }

    Alert.alert(
      "Confirmar",
      `Deseja aceitar o convite de ${amistoso.creator_name}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Aceitar",
          onPress: async () => {

            setAcceptingId(amistoso.id);

            const { data, error } = await supabase
              .from("amistosos")
              .update({
                status: "aceito",
                aceito_por: user.id,
              })
              .eq("id", amistoso.id)
              .select();  // ← Adicionar .select() para ver resultado

            setAcceptingId(null);


            if (error) {
              Alert.alert("Erro", `Não foi possível aceitar: ${error.message}`);
              return;
            }


            // ⭐ INCREMENTAR CONTADOR (só para Free)
            await incrementarAmistoso();

            // Atualizar UI imediatamente (otimista)
            setAmistosos(prev => 
              prev.map(a => a.id === amistoso.id ? { ...a, status: "aceito", aceito_por: user.id } : a)
            );

            // Perguntar se quer abrir WhatsApp
            if (amistoso.creator_telefone) {
              Alert.alert(
                "Convite aceito! 🎾",
                "Deseja entrar em contato via WhatsApp?",
                [
                  { text: "Agora não", style: "cancel" },
                  {
                    text: "Abrir WhatsApp",
                    onPress: () => abrirWhatsApp(amistoso),
                  },
                ]
              );
            } else {
              Alert.alert("Convite aceito! 🎾", "Bom jogo!");
            }
          },
        },
      ]
    );
  }

  function abrirWhatsApp(amistoso: Amistoso) {
    if (!amistoso.creator_telefone) {
      Alert.alert("Ops!", "Este usuário não cadastrou telefone.");
      return;
    }

    const telefone = amistoso.creator_telefone.replace(/\D/g, "");
    const mensagem = encodeURIComponent(
      `Olá, ${amistoso.creator_name}! Aceitei seu convite para jogar tênis. Vamos combinar os detalhes?`
    );
    const url = `https://wa.me/55${telefone}?text=${mensagem}`;

    Linking.openURL(url).catch(() => {
      Alert.alert("Erro", "Não foi possível abrir o WhatsApp.");
    });
  }

  function formatDate(dateString: string) {
    // Criar data em UTC e converter para horário local
    const date = new Date(dateString);
    
    // Obter componentes em horário local (não UTC)
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    
    return `${day}/${month} às ${hours}:${minutes}`;
  }

  function renderAmistoso({ item }: { item: Amistoso }) {
    const isMyAmistoso = item.creator_id === user?.id;
    const isAccepting = acceptingId === item.id;

    return (
      <View style={[styles.card, isMyAmistoso && styles.myCard]}>
        {/* Header do card */}
        <View style={styles.cardHeader}>
          <TouchableOpacity 
            style={styles.userInfo}
            onPress={() => router.push(`/atleta/${item.creator_id}` as any)}
            activeOpacity={0.7}
          >
            <Ionicons name="person-circle" size={40} color="#7D3CFF" />
            <View style={styles.userText}>
              <Text style={styles.userName}>{item.creator_name}</Text>
              <Text style={styles.userCategory}>{item.creator_category}</Text>
            </View>
          </TouchableOpacity>
          {isMyAmistoso && (
            <View style={item.status === "aceito" ? styles.acceptedBadge : styles.myBadge}>
              {item.status === "aceito" ? (
                <>
                  <Ionicons name="checkmark-circle" size={16} color="#FFF" />
                  <Text style={styles.acceptedBadgeText}>Aceito</Text>
                </>
              ) : (
                <Text style={styles.myBadgeText}>Meu convite</Text>
              )}
            </View>
          )}
        </View>

        {/* Informações do amistoso */}
        <View style={styles.infoRow}>
          <Ionicons name="calendar" size={18} color="#666" />
          <Text style={styles.infoText}>{formatDate(item.data)}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="location" size={18} color="#666" />
          <Text style={styles.infoText}>{item.local}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="tennisball" size={18} color="#666" />
          <Text style={styles.infoText}>{item.tipo_quadra}</Text>
        </View>

        {/* Categorias aceitas */}
        <Text style={styles.categoriesTitle}>Categorias aceitas:</Text>
        <View style={styles.categoriesContainer}>
          {item.categorias.map((cat, index) => (
            <View key={index} style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{cat}</Text>
            </View>
          ))}
        </View>

        {/* Descrição */}
        {item.descricao && (
          <Text style={styles.description} numberOfLines={2}>
            {item.descricao}
          </Text>
        )}

        {/* Botão de ação */}
        {!isMyAmistoso && item.status === "aberto" && (
          <TouchableOpacity
            style={[
              styles.actionButton,
              limiteAtingido && styles.actionButtonDisabled,
            ]}
            onPress={() => handleAceitar(item)}
            disabled={isAccepting || limiteAtingido}
          >
            <Ionicons 
              name={limiteAtingido ? "lock-closed" : "checkmark-circle"} 
              size={20} 
              color="#FFF" 
            />
            <Text style={styles.actionButtonText}>
              {isAccepting 
                ? "Aceitando..." 
                : limiteAtingido 
                ? "Limite atingido" 
                : "Aceitar convite"}
            </Text>
          </TouchableOpacity>
        )}
        
        {!isMyAmistoso && item.status === "aceito" && (
          <View style={styles.acceptedContainer}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.acceptedText}>Convite já aceito</Text>
          </View>
        )}

        {isMyAmistoso && (
          <View>
            <View style={styles.waitingContainer}>
              <Ionicons name="time-outline" size={18} color="#999" />
              <Text style={styles.waitingText}>Aguardando alguém aceitar...</Text>
            </View>
            
            {/* Botões de ação para o criador */}
            <View style={styles.creatorActionsRow}>
              <TouchableOpacity
                style={[styles.creatorActionButton, styles.editButton]}
                onPress={() => handleEditar(item)}
              >
                <Ionicons name="create-outline" size={18} color="#7D3CFF" />
                <Text style={styles.editButtonText}>Editar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.creatorActionButton, styles.cancelButton]}
                onPress={() => handleCancelar(item)}
              >
                <Ionicons name="trash-outline" size={18} color="#F44336" />
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header padrão */}
      <AppHeader
        title="Amistosos"
        subtitle="Encontre parceiros para jogar"
        showBack
      />

      {/* ⭐ CONTADOR PARA FREE */}
      {!isPremium && (
        <View style={styles.counterContainer}>
          <Text style={styles.counterTitle}>🎾 Amistosos este mês</Text>

          {/* Barra de progresso */}
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${(amistososMes / 2) * 100}%`,
                    backgroundColor: limiteAtingido ? "#FF4444" : "#7D3CFF",
                  },
                ]}
              />
            </View>
            <Text style={styles.counterText}>{amistososMes}/2</Text>
          </View>

          {/* Aviso de limite */}
          {limiteAtingido && (
            <View style={styles.limitAlert}>
              <Ionicons name="warning" size={20} color="#FF4444" />
              <Text style={styles.limitAlertText}>
                Você atingiu o limite do plano Free
              </Text>
            </View>
          )}

          {/* Amistosos restantes */}
          {!limiteAtingido && amistososMes > 0 && (
            <Text style={styles.remainingText}>
              {amistososRestantes} {amistososRestantes === 1 ? "amistoso restante" : "amistosos restantes"}
            </Text>
          )}

          {/* Link de upgrade */}
          <TouchableOpacity
            style={styles.upgradeLink}
            onPress={() => setShowUpgradeModal(true)}
          >
            <Ionicons name="star" size={16} color="#7D3CFF" />
            <Text style={styles.upgradeLinkText}>
              Upgrade para amistosos ilimitados
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Botão criar amistoso */}
      <TouchableOpacity
        style={styles.createButton}
        onPress={() => router.push("/criar-amistoso" as any)}
      >
        <Ionicons name="add-circle" size={24} color="#FFF" />
        <Text style={styles.createButtonText}>Criar convite</Text>
      </TouchableOpacity>

      {/* Lista de amistosos */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      ) : amistosos.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="tennisball-outline" size={80} color="#CCC" />
          <Text style={styles.emptyText}>Nenhum convite em aberto</Text>
          <Text style={styles.emptySubtext}>
            Seja o primeiro a criar um!
          </Text>
        </View>
      ) : (
        <FlatList
          data={amistosos}
          renderItem={renderAmistoso}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        />
      )}

      {/* ⭐ MODAL DE UPGRADE */}
      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature="Amistosos Ilimitados"
      />
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },

  // ⭐ ESTILOS DO CONTADOR
  counterContainer: {
    backgroundColor: "#FFF",
    padding: 20,
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  counterTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  progressBarContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  counterText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    minWidth: 30,
  },
  remainingText: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 12,
  },
  limitAlert: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    padding: 12,
    borderRadius: 8,
    gap: 8,
    marginBottom: 12,
  },
  limitAlertText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
    color: "#DC2626",
  },
  upgradeLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
  },
  upgradeLinkText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7D3CFF",
  },

  createButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    margin: 20,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  createButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
  listContent: {
    padding: 20,
    paddingTop: 0,
  },
  card: {
    backgroundColor: "#F8F9FA",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#E5E5E5",
  },
  myCard: {
    borderColor: "#7D3CFF",
    backgroundColor: "#F5F3FF",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  badgesContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8, // Espaçamento entre badges
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  userText: {
    gap: 4,
  },
  userName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  userCategory: {
    fontSize: 13,
    color: "#666",
  },
  myBadge: {
    backgroundColor: "#7D3CFF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  myBadgeText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
  acceptedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#4CAF50",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  acceptedBadgeText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
  acceptedContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginTop: 8,
    gap: 8,
    backgroundColor: "#E8F5E9",
    borderRadius: 10,
  },
  acceptedText: {
    fontSize: 14,
    color: "#4CAF50",
    fontWeight: "600",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#666",
  },
  categoriesTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#666",
    marginTop: 12,
    marginBottom: 8,
  },
  categoriesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  categoryBadge: {
    backgroundColor: "#E8E0FF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  categoryText: {
    fontSize: 12,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  description: {
    fontSize: 14,
    color: "#666",
    fontStyle: "italic",
    marginTop: 8,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#4CAF50",
    padding: 14,
    borderRadius: 10,
    marginTop: 12,
    gap: 8,
  },
  actionButtonDisabled: {
    backgroundColor: "#9CA3AF",
  },
  actionButtonText: {
    color: "#FFF",
    fontSize: 15,
    fontWeight: "700",
  },
  waitingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginTop: 8,
    gap: 8,
  },
  waitingText: {
    fontSize: 13,
    color: "#999",
    fontStyle: "italic",
  },
  creatorActionsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  creatorActionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
    borderWidth: 1.5,
  },
  editButton: {
    backgroundColor: "#F5F3FF",
    borderColor: "#7D3CFF",
  },
  editButtonText: {
    color: "#7D3CFF",
    fontSize: 14,
    fontWeight: "600",
  },
  cancelButton: {
    backgroundColor: "#FFEBEE",
    borderColor: "#F44336",
  },
  cancelButtonText: {
    color: "#F44336",
    fontSize: 14,
    fontWeight: "600",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#999",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#999",
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#CCC",
    marginTop: 8,
  },
});
