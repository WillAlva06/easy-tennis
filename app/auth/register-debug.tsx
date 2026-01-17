import { router } from "expo-router";
import { useState } from "react";
import {
    Alert,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";

// XP SYSTEM
import { addXP, XP_REWARDS } from "../../utils/xp";

export default function RegisterScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!email || !password) {
      Alert.alert("Atenção", "Preencha email e senha.");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      setLoading(false);
      Alert.alert("Erro ao registrar", error.message);
      return;
    }


    const userId = data.user?.id ?? data.session?.user?.id ?? null;

    if (!userId) {
      setLoading(false);
      Alert.alert(
        "Conta criada!",
        "Enviamos um link para confirmar seu email.\n\nDepois de confirmar, faça login normalmente."
      );
      router.replace("../auth/welcome");
      return;
    }

    
    try {
      const profileData = {
        id: userId,
        name: "",
        city: "",
        state: "",
        level: 1,
        xp: 0,
        xp_proximo_nivel: 100,
      };
      
      
      const { data: insertData, error: insertError } = await supabase
        .from("profiles")
        .insert(profileData);

      if (insertError) {
        setLoading(false);
        Alert.alert("Erro ao registrar", `Database error saving new user\n\nDetalhes: ${insertError.message}`);
        return;
      }


      await addXP(userId, XP_REWARDS.signup);

      setLoading(false);
      Alert.alert(
        "Conta criada!",
        "Seu cadastro foi concluído com sucesso!"
      );

      router.replace("../auth/welcome");
      
    } catch (err) {
      setLoading(false);
      Alert.alert("Erro ao registrar", `Database error saving new user\n\nErro: ${err}`);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Criar Conta (DEBUG)</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        style={styles.input}
        placeholder="Senha"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity
        style={styles.button}
        onPress={handleRegister}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Criando..." : "Criar Conta (DEBUG)"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => router.push("/auth/login")}
        style={{ marginTop: 18, alignSelf: "center" }}
      >
        <Text style={{ color: "#7D3CFF", fontWeight: "600" }}>
          Já tenho conta
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 30,
    color: "#7D3CFF",
  },
  input: {
    width: "100%",
    backgroundColor: "#F1F3F6",
    padding: 14,
    borderRadius: 10,
    marginBottom: 14,
    fontSize: 16,
  },
  button: {
    backgroundColor: "#7D3CFF",
    padding: 14,
    borderRadius: 10,
    marginTop: 10,
  },
  buttonText: {
    color: "#FFF",
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
  },
});
