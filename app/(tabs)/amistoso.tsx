// app/(tabs)/amistoso.tsx
// Layout: Botões Criar/Registrar + Contador + Cards de Convites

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
  View,
} from "react-native";
import AppHeader from "../../components/AppHeader";
import UpgradeModal from "@/components/UpgradeModalUniversal";
import { useAuth } from "../../context/AuthContext";
import { useAmistosos } from "../../hooks/useAmistosos";
import { usePlano } from "../../hooks/usePlano";
import { supabase } from "../../lib/supabase";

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
            category,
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
        creator_category: a.profiles?.category || "Sem categoria",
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
            setAmistosos((prev) => prev.filter((a) => a.id !== amistoso.id));
            Alert.alert("Sucesso", "Convite cancelado!");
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

            const { error } = await supabase
              .from("amistosos")
              .update({
                status: "aceito",
                aceito_por: user.id,
              })
              .eq("id", amistoso.id);

            setAcceptingId(null);

            if (error) {
              Alert.alert("Erro", `Não foi possível aceitar: ${error.message}`);
              return;
            }

            // ⭐ INCREMENTAR CONTADOR (só para Free)
            await incrementarAmistoso();

            // Atualizar UI imediatamente (otimista)
            setAmistosos((prev) =>
              prev.map((a) =>
                a.id === amistoso.id ? { ...a, status: "aceito" } : a
              )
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
                    onPress: () => {
                      let phone = amistoso.creator_telefone!.replace(
                        /\D/g,
                        ""
                      );
                      // Adicionar código do país se não tiver
                      if (!phone.startsWith("55") && phone.length === 11) {
                        phone = "55" + phone;
                      }
                      const message = encodeURIComponent(
                        `Olá ${amistoso.creator_name}! Acabei de aceitar seu convite para jogar tênis. Vamos combinar os detalhes?`
                      );
                      Linking.openURL(`https://wa.me/${phone}?text=${message}`);
                    },
                  },
                ]
              );
            } else {
              Alert.alert("Sucesso!", "Convite aceito! 🎾");
            }
          },
        },
      ]
    );
  }

  function renderAmistoso({ item }: { item: Amistoso }) {
    const isMeuConvite = item.creator_id === user?.id;
    const isAceito = item.status === "aceito";

    return (
      <View style={styles.card}>
        {/* Header com nome e badge */}
        <View style={styles.cardHeader}>
          <TouchableOpacity 
            style={styles.headerLeft}
            onPress={() => router.push(`/atleta/${item.creator_id}` as any)}
            activeOpacity={0.7}
          >
            <Ionicons name="tennisball" size={20} color="#6D4AFF" />
            <View>
              <View style={styles.nameRow}>
                <Text style={styles.creatorName}>{item.creator_name}</Text>
                <Ionicons name="chevron-forward" size={14} color="#9CA3AF" />
              </View>
              <Text style={styles.creatorCategory}>{item.creator_category}</Text>
              <Text style={styles.tapHint}>Toque para ver perfil</Text>
            </View>
          </TouchableOpacity>
          {isAceito && (
            <View style={styles.aceitoBadge}>
              <Text style={styles.aceitoText}>Aceito</Text>
            </View>
          )}
        </View>

        {/* Data e horário */}
        <View style={styles.infoRow}>
          <Ionicons name="calendar-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>
            {new Date(item.data).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
            })} às {new Date(item.data).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
        </View>

        {/* Tipo de quadra */}
        <View style={styles.infoRow}>
          <Ionicons name="tennisball-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>{item.tipo_quadra}</Text>
        </View>

        {/* Local */}
        {item.local && (
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{item.local}</Text>
          </View>
        )}

        {/* Separador */}
        <View style={styles.separator} />

        {/* Aceita jogar com */}
        <Text style={styles.sectionLabel}>Aceita jogar com:</Text>
        <View style={styles.infoRow}>
          <Ionicons name="trophy-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>{item.categorias.join(", ")}</Text>
        </View>

        {item.descricao && (
          <Text style={styles.descricao}>{item.descricao}</Text>
        )}

        {isMeuConvite ? (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => handleCancelar(item)}
          >
            <Text style={styles.cancelButtonText}>Cancelar Convite</Text>
          </TouchableOpacity>
        ) : !isAceito ? (
          <TouchableOpacity
            style={[
              styles.aceitarButton,
              acceptingId === item.id && styles.buttonDisabled,
            ]}
            onPress={() => handleAceitar(item)}
            disabled={acceptingId === item.id}
          >
            <Text style={styles.aceitarButtonText}>
              {acceptingId === item.id ? "Aceitando..." : "Aceitar Convite"}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Botões Criar e Registrar */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.buttonPrimary}
          onPress={() => {
            if (!podeEnviar) {
              setShowUpgradeModal(true);
              return;
            }
            router.push("/criar-amistoso");
          }}
        >
          <Ionicons name="add-circle-outline" size={16} color="#FFF" />
          <Text style={styles.buttonPrimaryText}>Criar Convite</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.buttonSecondary}
          onPress={() => router.push("/register-match" as any)}
        >
          <Ionicons name="trophy-outline" size={16} color="#6D4AFF" />
          <Text style={styles.buttonSecondaryText}>Registrar amistoso</Text>
        </TouchableOpacity>
      </View>

      {/* Contador de Convites (apenas Free) */}
      {!isPremium && (
        <View style={styles.counterContainer}>
          <View style={styles.counterContent}>
            <Ionicons name="information-circle-outline" size={20} color="#6B7280" />
            <Text style={styles.counterText}>
              Convites aceitos este mês: {amistososMes}/2
            </Text>
          </View>
          {limiteAtingido && (
            <TouchableOpacity
              style={styles.upgradeButton}
              onPress={() => setShowUpgradeModal(true)}
            >
              <Text style={styles.upgradeButtonText}>Upgrade</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Lista de Convites */}
      <FlatList
        data={amistosos}
        renderItem={renderAmistoso}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="tennisball-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyText}>Nenhum convite disponível</Text>
            <Text style={styles.emptySubtext}>
              Crie um convite ou aguarde convites compatíveis com sua categoria
            </Text>
          </View>
        }
      />

      <UpgradeModal
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        feature="amistosos"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  buttonContainer: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  buttonPrimary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonPrimaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  buttonSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#EEF2FF",
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonSecondaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6D4AFF",
  },
  counterContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f9f8f6ff",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#dedddbff",
  },
  counterContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  counterText: {
    fontSize: 14,
    color: "#6D4AFF",
    fontWeight: "600",
  },
  upgradeButton: {
    backgroundColor: "#F59E0B",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
  },
  upgradeButtonText: {
    fontSize: 12,
    fontWeight: "700",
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
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  creatorName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },
  creatorCategory: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  tapHint: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 2,
    fontStyle: "italic",
  },
  separator: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 12,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#4B5563",
    marginBottom: 8,
  },
  aceitoBadge: {
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  aceitoText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#059669",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#6B7280",
  },
  descricao: {
    fontSize: 14,
    color: "#4B5563",
    marginTop: 8,
    fontStyle: "italic",
  },
  aceitarButton: {
    backgroundColor: "#6D4AFF",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 12,
  },
  aceitarButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  cancelButton: {
    backgroundColor: "#FEE2E2",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 12,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#DC2626",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 16,
    color: "#6B7280",
    fontWeight: "600",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
