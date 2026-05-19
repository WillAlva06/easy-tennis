// app/atleta/[id]/seguidores.tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  RefreshControl,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import { supabase } from "../../../lib/supabase";
import { normalizeImageUrl } from "../../../lib/imageUtils";
import BottomTabBar from "@/components/BottomTabBar";

interface Follower {
  id: string;
  name: string;
  username: string;
  foto_url: string | null;
  categoria: string;
  level: number;
}

interface FollowersListProps {
  type: "seguidores" | "seguindo";
}

export default function FollowersList() {
  const { id, type } = useLocalSearchParams();
  const router = useRouter();
  const [followers, setFollowers] = useState<Follower[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    async function getCurrentUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
      }
    }
    getCurrentUser();
  }, []);

  useEffect(() => {
    if (id && type) {
      loadFollowers();
    }
  }, [id, type]);

  async function loadFollowers() {
    try {
      setLoading(true);

      if (type === "seguidores") {
        // Buscar quem segue este usuário
        const { data: followersData, error } = await supabase
          .from("followers")
          .select(
            `
            follower_id,
            follower:profiles!follower_id(id, name, username, foto_url, categoria, level)
            `
          )
          .eq("following_id", id);

        if (error) throw error;

        const formattedFollowers = followersData?.map((f: any) => ({
          id: f.follower_id,
          ...f.follower,
        })) || [];

        setFollowers(formattedFollowers);
      } else {
        // Buscar quem este usuário segue
        const { data: followingData, error } = await supabase
          .from("followers")
          .select(
            `
            following_id,
            following:profiles!following_id(id, name, username, foto_url, categoria, level)
            `
          )
          .eq("follower_id", id);

        if (error) throw error;

        const formattedFollowing = followingData?.map((f: any) => ({
          id: f.following_id,
          ...f.following,
        })) || [];

        setFollowers(formattedFollowing);
      }
    } catch (err) {
      console.error("Erro ao carregar followers:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function handleFollowerPress(followerId: string) {
    router.push(`/atleta/${followerId}` as any);
  }

  function renderFollower({ item }: { item: Follower }) {
    const fotoUrl = normalizeImageUrl(item.foto_url);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => handleFollowerPress(item.id)}
        activeOpacity={0.7}
      >
        <View style={styles.cardContent}>
          {/* Foto */}
          {fotoUrl ? (
            <Image source={{ uri: fotoUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={24} color="#6D4AFF" />
            </View>
          )}

          {/* Info */}
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.username} numberOfLines={1}>
              @{item.username}
            </Text>
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Ionicons name="ribbon" size={12} color="#6D4AFF" />
                <Text style={styles.statText}>{item.categoria || "N/A"}</Text>
              </View>
              <View style={styles.stat}>
                <Ionicons name="trophy" size={12} color="#FFD700" />
                <Text style={styles.statText}>Nível {item.level || 0}</Text>
              </View>
            </View>
          </View>

          {/* Chevron */}
          <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
        </View>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeader
          title={type === "seguidores" ? "Seguidores" : "Seguindo"}
          showBack
        />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title={type === "seguidores" ? "Seguidores" : "Seguindo"}
        showBack
      />

      {followers.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="person-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>
            {type === "seguidores" ? "Sem seguidores" : "Não está seguindo ninguém"}
          </Text>
          <Text style={styles.emptyText}>
            {type === "seguidores"
              ? "Quando alguém começar a seguir você, aparecerá aqui"
              : "Comece a seguir atletas para ver aqui"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={followers}
          renderItem={renderFollower}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFollowers();
              }}
              colors={["#6D4AFF"]}
            />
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
    backgroundColor: "#FFF",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 8,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "#6D4AFF",
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 2,
  },
  username: {
    fontSize: 12,
    color: "#9CA3AF",
    marginBottom: 6,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statText: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "500",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
  },
});
