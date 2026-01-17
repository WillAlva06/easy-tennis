// components/NotificationBell.tsx - Sino com Badge Dinâmico
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { supabase } from "../lib/supabase";

export default function NotificationBell() {
  const router = useRouter();
  const [notificacoesNaoLidas, setNotificacoesNaoLidas] = useState(0);

  useEffect(() => {
    carregarNotificacoesNaoLidas();
    
    // Atualizar a cada 30 segundos
    const interval = setInterval(carregarNotificacoesNaoLidas, 30000);
    
    return () => clearInterval(interval);
  }, []);

  async function carregarNotificacoesNaoLidas() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { count, error } = await supabase
        .from("notificacoes")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("lida", false);

      if (error) throw error;

      setNotificacoesNaoLidas(count || 0);
    } catch (error) {
      console.error("Erro ao carregar notificações não lidas:", error);
    }
  }

  function handlePress() {
    // Verificar se é empresa ou jogador
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;

      supabase
        .from("profiles")
        .select("tipo_empresa")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (data?.tipo_empresa === "academia") {
            router.push("/empresa/academia/notificacoes");
          } else if (data?.tipo_empresa === "loja") {
            router.push("/empresa/loja/notificacoes");
          } else if (data?.tipo_empresa === "professor") {
            router.push("/empresa/professor/notificacoes");
          } else if (data?.tipo_empresa === "servico") {
            router.push("/empresa/servico/notificacoes");
          } else {
            // Jogador
            router.push("/notificacoes");
          }
        });
    });
  }

  return (
    <TouchableOpacity style={styles.container} onPress={handlePress}>
      <Ionicons name="notifications-outline" size={26} color="#6D4AFF" />
      {notificacoesNaoLidas > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {notificacoesNaoLidas > 99 ? "99+" : notificacoesNaoLidas}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    padding: 4,
  },
  badge: {
    position: "absolute",
    top: 0,
    right: 0,
    backgroundColor: "#EF4444",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: "#FFF",
  },
  badgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#FFF",
  },
});
