// components/AppHeader.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View, Image } from "react-native";
import NotificationBell from "./NotificationBell";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";


interface Props {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  showNotifications?: boolean;
  rightIcon?: React.ReactNode;
  onPhotoPress?: () => void;
}

interface ProfileData {
  id: string;
  name: string;
  username: string;
  foto_url: string | null;
}

// ✅ AVATARES COM IONICONS (sempre funcionam!)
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

export default function AppHeader({ 
  title, 
  subtitle, 
  showBack = false, 
  showNotifications = true,
  rightIcon,
  onPhotoPress
}: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);


  useEffect(() => {
    loadProfile();
  }, [user]);

  async function loadProfile() {
    try {
      if (!user?.id) return;

      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, username, foto_url")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      setProfile(data);
    } catch (err) {
      console.error("Erro ao carregar perfil:", err);
    }
  }

  // ✅ FUNÇÃO: Renderizar avatar ou foto
  function renderAvatar(url: string | null | undefined, size: number = 40) {
    // Se começa com "avatar_", é um ícone do Ionicons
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

    // ✅ CORRIGIDO: Se é uma URL normal (http, file, ou Supabase), mostrar imagem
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

    // Placeholder padrão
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

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {showBack ? (
          // Seta de voltar (nas outras páginas)
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
          </TouchableOpacity>
        ) : onPhotoPress ? (
          // ✅ CORRIGIDO: Usar renderAvatar() que trata "avatar_9" como ícone
          <TouchableOpacity 
            onPress={onPhotoPress}
            style={styles.profilePhotoButton}
          >
            {renderAvatar(profile?.foto_url, 40)}
          </TouchableOpacity>
        ) : (
          // Espaço vazio (em outras páginas sem drawer)
          <View style={{ width: 26 }} />
        )}


        <View style={styles.textContainer}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>


        {rightIcon ? (
          rightIcon
        ) : showNotifications ? (
          <NotificationBell />
        ) : (
          <View style={{ width: 26 }} />
        )}
      </View>
    </View>
  );
}


const styles = StyleSheet.create({
  container: {
    paddingTop: 65,
    paddingBottom: 18,
    backgroundColor: "#FFF",
    borderBottomWidth: 0.5,
    borderColor: "#fff",
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    paddingRight: 10,
    paddingVertical: 4,
  },
  profilePhotoButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: "hidden",
    marginRight: 10,
  },
  profilePhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#6D4AFF",
  },
  profilePhotoPlaceholder: {
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
  },
  textContainer: {
    flex: 1,
    alignItems: "center",
  },
  title: {
    fontSize: 22,
    color: "#6D4AFF",
    fontWeight: "700",
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 13,
    color: "#777",
    marginTop: 2,
  },
});
