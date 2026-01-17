// app/(tabs)/_layout.tsx
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../../components/AppHeader";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  
  const headerConfig: Record<string, { title: string; subtitle: string }> = {
    menu: { title: "Menu +Tennis", subtitle: "Escolha uma categoria" },
    amistoso: { title: "Amistosos", subtitle: "Convites e partidas casuais" },
    conquistas: { title: "Conquistas", subtitle: "XP, Níveis e Medalhas" },
    eventos: { title: "Eventos", subtitle: "Aulas, clínicas e torneios" },
    profile: { title: "Meu Perfil", subtitle: "Informações e estatísticas" },
  };

  // Ajuste específico por plataforma
  const getTabBarHeight = () => {
    if (Platform.OS === 'ios') {
      return 42 + insets.bottom;
    } else {
      return 70 + insets.bottom;
    }
  };

  const getTabBarPaddingBottom = () => {
    if (Platform.OS === 'ios') {
      return insets.bottom > 0 ? insets.bottom : 8;
    } else {
      return insets.bottom > 0 ? insets.bottom : 12;
    }
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        header: ({ route }) => {
          const h = headerConfig[route.name] || { title: "+Tennis", subtitle: "" };
          return <AppHeader title={h.title} subtitle={h.subtitle} showBack={false} />;
        },
        tabBarActiveTintColor: "#6D4AFF",
        tabBarInactiveTintColor: "#999",
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: 0,
          elevation: 5,
          height: getTabBarHeight(),
          paddingBottom: getTabBarPaddingBottom(),
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen
        name="menu"
        options={{
          title: "Início",
          tabBarIcon: ({ color }) => <Ionicons name="home-outline" size={22} color={color} />,
        }}
      />

      <Tabs.Screen
        name="amistoso"
        options={{
          title: "Amistoso",
          tabBarIcon: ({ color }) => <Ionicons name="tennisball-outline" size={22} color={color} />,
        }}
      />

      <Tabs.Screen
        name="conquistas"
        options={{
          title: "Conquistas",
          tabBarIcon: ({ color }) => <Ionicons name="trophy-outline" size={22} color={color} />,
        }}
      />

      <Tabs.Screen
        name="eventos"
        options={{
          title: "Eventos",
          tabBarIcon: ({ color }) => <Ionicons name="calendar-outline" size={22} color={color} />,
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color }) => <Ionicons name="person-outline" size={22} color={color} />,
        }}
      />
    </Tabs>
  );
}
