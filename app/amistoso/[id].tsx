import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
    Alert,
    ScrollView,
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
import BottomTabBar from '@/components/BottomTabBar';

interface AmistosoDetalhes {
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
  aceito_por: string | null;
  aceito_por_name: string | null;
}

export default function AmistosoDetalhesScreen() {
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  const { isPremium } = usePlano();
  const { podeEnviar, incrementarAmistoso } = useAmistosos();

  const [amistoso, setAmistoso] = useState<AmistosoDetalhes | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  useEffect(() => {
    loadAmistoso();
  }, [id]);

  async function loadAmistoso() {
    try {
      const { data, error } = await supabase
        .from("amistosos")
        .select(`
          *,
          creator:profiles!amistosos_creator_id_fkey (
            name,
            category
          ),
          aceito:profiles!amistosos_aceito_por_fkey (
            name
          )
        `)
        .eq("id", id)
        .single();

      if (error) {
        Alert.alert("Erro", "Não foi possível carregar o convite.");
        router.back();
        return;
      }

      setAmistoso({
        id: data.id,
        creator_id: data.creator_id,
        data: data.data,
        local: data.local,
        categorias: data.categorias,
        tipo_quadra: data.tipo_quadra,
        descricao: data.descricao,
        status: data.status,
        creator_name: data.creator?.name || "Usuário",
        creator_category: data.creator?.category || "Sem categoria",
        aceito_por: data.aceito_por,
        aceito_por_name: data.aceito?.name || null,
      });
    } catch (err) {
    } finally {
      setLoading(false);
    }
  }

  async function handleAceitar() {
    if (!user?.id || !amistoso) return;

    // ⭐ VERIFICAR LIMITE ANTES DE ACEITAR
    if (!podeEnviar) {
      setShowUpgradeModal(true);
      return;
    }

    Alert.alert(
      "Confirmar",
      "Deseja aceitar este convite?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Aceitar",
          onPress: async () => {
            setActionLoading(true);

            const { error } = await supabase
              .from("amistosos")
              .update({
                status: "aceito",
                aceito_por: user.id,
              })
              .eq("id", amistoso.id);

            setActionLoading(false);

            if (error) {
              Alert.alert("Erro", "Não foi possível aceitar o convite.");
              return;
            }

            // ⭐ INCREMENTAR CONTADOR (só para Free)
            await incrementarAmistoso();

            Alert.alert("Sucesso!", "Convite aceito! Bom jogo! 🎾", [
              { text: "OK", onPress: () => router.back() },
            ]);
          },
        },
      ]
    );
  }

  async function handleCancelar() {
    if (!user?.id || !amistoso) return;

    Alert.alert(
      "Confirmar",
      "Deseja cancelar este convite?",
      [
        { text: "Não", style: "cancel" },
        {
          text: "Sim, cancelar",
          style: "destructive",
          onPress: async () => {
            setActionLoading(true);

            const { error } = await supabase
              .from("amistosos")
              .update({ status: "cancelado" })
              .eq("id", amistoso.id);

            setActionLoading(false);

            if (error) {
              Alert.alert("Erro", "Não foi possível cancelar o convite.");
              return;
            }

            Alert.alert("Convite cancelado", "", [
              { text: "OK", onPress: () => router.back() },
            ]);
          },
        },
      ]
    );
  }

  function formatDate(dateString: string) {
    // Criar data em UTC e exibir em horário local
    const date = new Date(dateString);
    
    // Obter componentes em horário local (JavaScript faz a conversão automaticamente)
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    
    return `${day}/${month}/${year} às ${hours}:${minutes}`;
  }

  if (loading || !amistoso) {
    return (
      <View style={styles.container}>
        <AppHeader title="Carregando..." showBack />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Carregando...</Text>
        </View>
      </View>
    );
  }

  const isMyAmistoso = amistoso.creator_id === user?.id;
  const isAceito = amistoso.status === "aceito";

  return (
    <View style={styles.container}>
      <AppHeader title="Detalhes do convite" showBack />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Status */}
        {isAceito && (
          <View style={styles.statusBanner}>
            <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
            <Text style={styles.statusText}>
              Convite aceito por {amistoso.aceito_por_name}!
            </Text>
          </View>
        )}

        {/* Criador */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Criado por</Text>
          <View style={styles.userCard}>
            <Ionicons name="person-circle" size={50} color="#7D3CFF" />
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{amistoso.creator_name}</Text>
              <Text style={styles.userCategory}>{amistoso.creator_category}</Text>
            </View>
          </View>
        </View>

        {/* Informações */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informações</Text>

          <View style={styles.infoRow}>
            <Ionicons name="calendar" size={24} color="#7D3CFF" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Data e Hora</Text>
              <Text style={styles.infoValue}>{formatDate(amistoso.data)}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="location" size={24} color="#7D3CFF" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Local</Text>
              <Text style={styles.infoValue}>{amistoso.local}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="tennisball" size={24} color="#7D3CFF" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Tipo de Quadra</Text>
              <Text style={styles.infoValue}>{amistoso.tipo_quadra}</Text>
            </View>
          </View>
        </View>

        {/* Categorias */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Categorias aceitas</Text>
          <View style={styles.categoriesContainer}>
            {amistoso.categorias.map((cat, index) => (
              <View key={index} style={styles.categoryBadge}>
                <Text style={styles.categoryText}>{cat}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Descrição */}
        {amistoso.descricao && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Descrição</Text>
            <Text style={styles.description}>{amistoso.descricao}</Text>
          </View>
        )}

        {/* Botões de ação */}
        {!isAceito && (
          <View style={styles.actionsContainer}>
            {isMyAmistoso ? (
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleCancelar}
                disabled={actionLoading}
              >
                <Text style={styles.cancelButtonText}>
                  {actionLoading ? "Cancelando..." : "Cancelar convite"}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[
                  styles.acceptButton,
                  !podeEnviar && styles.acceptButtonDisabled,
                ]}
                onPress={handleAceitar}
                disabled={actionLoading || !podeEnviar}
              >
                <Ionicons 
                  name={podeEnviar ? "checkmark-circle" : "lock-closed"} 
                  size={24} 
                  color="#FFF" 
                />
                <Text style={styles.acceptButtonText}>
                  {actionLoading 
                    ? "Aceitando..." 
                    : !podeEnviar 
                    ? "Limite atingido - Upgrade" 
                    : "Aceitar convite"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>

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
  content: {
    padding: 20,
    paddingBottom: 40,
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
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    gap: 12,
  },
  statusText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#4CAF50",
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
    color: "#333",
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    padding: 16,
    borderRadius: 12,
    gap: 16,
  },
  userInfo: {
    gap: 4,
  },
  userName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  userCategory: {
    fontSize: 14,
    color: "#666",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 16,
  },
  infoContent: {
    flex: 1,
    gap: 4,
  },
  infoLabel: {
    fontSize: 13,
    color: "#666",
  },
  infoValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  categoriesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  categoryBadge: {
    backgroundColor: "#E8E0FF",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  categoryText: {
    fontSize: 14,
    color: "#7D3CFF",
    fontWeight: "600",
  },
  description: {
    fontSize: 16,
    color: "#666",
    lineHeight: 24,
  },
  actionsContainer: {
    marginTop: 20,
  },
  acceptButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7D3CFF",
    padding: 18,
    borderRadius: 12,
    gap: 12,
  },
  acceptButtonDisabled: {
    backgroundColor: "#9CA3AF",
  },
  acceptButtonText: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "700",
  },
  cancelButton: {
    backgroundColor: "#FF5252",
    padding: 18,
    borderRadius: 12,
  },
  cancelButtonText: {
    color: "#FFF",
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
  },
});
