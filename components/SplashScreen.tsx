// ✅ SPLASH SCREEN COM LOGO PULSANDO
// - Logo do +Tennis com animação de pulso suave
// - Sem texto "Carregando..."
// - Sem spinner giratório

import { View, Image, Animated, Easing } from "react-native";
import { useEffect, useRef } from "react";

interface SplashScreenProps {
  message?: string; // Mantido para compatibilidade, mas não usado
}

export function SplashScreen({ message }: SplashScreenProps) {
  const pulseValue = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // ✅ Animação de pulso contínua
    Animated.loop(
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
    ).start();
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
