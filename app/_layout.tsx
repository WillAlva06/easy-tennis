// ✅ ROOT LAYOUT COM GESTURE HANDLER ROOT VIEW
// - Envolve tudo com GestureHandlerRootView (OBRIGATÓRIO no iOS)
// - Splash com logo pulsando (sem texto/spinner)
// - DrawerProvider funciona perfeitamente

// ✅ CRUCIAL: Importar gesture-handler ANTES de tudo
import 'react-native-gesture-handler';

import { useEffect, useRef } from "react";
import { View, Image, Animated, Easing } from "react-native";
import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider, useAuth } from "../context/AuthContext";

// ✅ Componente de Splash com logo pulsando
function SplashScreenComponent() {
  const pulseValue = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // ✅ Animação de pulso contínua
    const animation = Animated.loop(
      Animated.sequence([
        // Aumenta (1.0 → 1.15)
        Animated.timing(pulseValue, {
          toValue: 1.15,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        // Diminui (1.15 → 1.0)
        Animated.timing(pulseValue, {
          toValue: 1,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    
    animation.start();

    return () => {
      animation.stop();
    };
  }, [pulseValue]);

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#6D4AFF",
      }}
    >
      {/* Logo com animação de pulso */}
      <Animated.Image
        source={require("../assets/images/logo-tennis-branco.png")}
        style={{
          width: 120,
          height: 120,
          resizeMode: "contain",
          transform: [{ scale: pulseValue }],
        }}
      />
    </View>
  );
}

// ✅ Componente que mostra splash ou Stack
function RootLayoutContent() {
  const { loading } = useAuth();

  // ✅ Se loading === true, mostra SplashScreen
  if (loading) {
    return <SplashScreenComponent />;
  }

  // ✅ Renderiza o Stack com todas as rotas
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  );
}

// ✅ Root Layout Principal
export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <RootLayoutContent />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
