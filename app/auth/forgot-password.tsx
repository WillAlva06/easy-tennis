import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");

  const fade = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  async function handleRecover() {
    if (!email) {
      Alert.alert("Atenção", "Digite seu email.");
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: "maistennis://auth/reset-password",
    });

    if (error) {
      Alert.alert("Erro", error.message);
      return;
    }

    Alert.alert(
      "Email enviado!",
      "Verifique sua caixa de entrada para redefinir sua senha."
    );

    router.push("/auth/login");
  }

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.card,
          {
            opacity: fade,
            transform: [{ translateY }],
          },
        ]}
      >
        <Text style={styles.title}>Recuperar Senha</Text>
        <Text style={styles.subtitle}>
          Digite seu email e enviaremos um link.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Seu email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <TouchableOpacity style={styles.button} onPress={handleRecover}>
          <Text style={styles.buttonText}>Enviar link</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push("/auth/login")}>
          <Text style={styles.back}>Voltar ao login</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F6FF",
    justifyContent: "center",
    paddingHorizontal: 24,
  },

  card: {
    backgroundColor: "#FFF",
    padding: 26,
    borderRadius: 18,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    alignItems: "center",
  },

  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#6D4AFF",
    marginBottom: 6,
  },

  subtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 20,
    textAlign: "center",
  },

  input: {
    backgroundColor: "#F1F3F6",
    width: "100%",
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
    marginBottom: 14,
  },

  button: {
    backgroundColor: "#6D4AFF",
    width: "100%",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 6,
  },

  buttonText: {
    textAlign: "center",
    color: "#FFF",
    fontSize: 17,
    fontWeight: "700",
  },

  back: {
    marginTop: 16,
    color: "#6D4AFF",
    fontWeight: "600",
  },
});
