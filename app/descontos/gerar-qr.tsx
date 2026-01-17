// app/descontos/gerar-qr.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import AppHeader from "../../components/AppHeader";
import { usePlano } from "../../hooks/usePlano";
import { supabase } from "../../lib/supabase";
import BottomTabBar from '@/components/BottomTabBar';

type Loja = {
  id: string;
  nome: string;
  desconto_percentual: number;
  distancia?: number; // em km
};

type QRCodeData = {
  codigo: string;
  loja_id: string;
  loja_nome: string;
  desconto: number;
  expira_em: Date;
};

export default function GerarQRScreen() {
  const router = useRouter();
  const { isPremium } = usePlano();
  const [lojas, setLojas] = useState<Loja[]>([]);
  const [lojaSelecionada, setLojaSelecionada] = useState<Loja | null>(null);
  const [qrCode, setQrCode] = useState<QRCodeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tempoRestante, setTempoRestante] = useState(300); // 5 minutos em segundos

  useEffect(() => {
    if (!isPremium) {
      Alert.alert(
        "Premium Necessário",
        "Apenas usuários Premium podem gerar QR Codes de desconto.",
        [{ text: "OK", onPress: () => router.back() }]
      );
      return;
    }

    loadLojas();
  }, [isPremium]);

  useEffect(() => {
    if (qrCode) {
      const interval = setInterval(() => {
        const agora = new Date();
        const diff = Math.floor(
          (qrCode.expira_em.getTime() - agora.getTime()) / 1000
        );

        if (diff <= 0) {
          setQrCode(null);
          setTempoRestante(300);
          Alert.alert("QR Code Expirado", "Gere um novo QR Code para continuar.");
        } else {
          setTempoRestante(diff);
        }
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [qrCode]);

  async function loadLojas() {
    try {
      // Buscar lojas próximas (mock por enquanto)
      const lojasProximas: Loja[] = [
        { id: "1", nome: "Tênis Shop", desconto_percentual: 10, distancia: 0.5 },
        { id: "2", nome: "Sport Center", desconto_percentual: 15, distancia: 1.2 },
        { id: "3", nome: "Raquete Pro", desconto_percentual: 20, distancia: 2.3 },
        { id: "4", nome: "Ace Tennis", desconto_percentual: 12, distancia: 3.1 },
      ];

      setLojas(lojasProximas);
    } catch (err) {
      Alert.alert("Erro", "Não foi possível carregar as lojas");
    } finally {
      setLoading(false);
    }
  }

  async function gerarQRCode(loja: Loja) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        return;
      }

      // Gerar código único
      const codigo = `QR-${user.id.substring(0, 8)}-${loja.id}-${Date.now()}`;
      const expiraEm = new Date(Date.now() + 5 * 60 * 1000); // 5 minutos

      // Salvar no banco
      const { error } = await supabase.from("qr_descontos").insert({
        user_id: user.id,
        loja_id: loja.id,
        codigo,
        desconto_percentual: loja.desconto_percentual,
        expira_em: expiraEm.toISOString(),
        usado: false,
      });

      if (error) {
        Alert.alert("Erro", "Não foi possível gerar o QR Code");
        return;
      }

      setLojaSelecionada(loja);
      setQrCode({
        codigo,
        loja_id: loja.id,
        loja_nome: loja.nome,
        desconto: loja.desconto_percentual,
        expira_em: expiraEm,
      });
      setTempoRestante(300);
    } catch (err) {
      Alert.alert("Erro", "Ocorreu um erro ao gerar o QR Code");
    }
  }

  function formatarTempo(segundos: number): string {
    const minutos = Math.floor(segundos / 60);
    const segs = segundos % 60;
    return `${minutos}:${segs.toString().padStart(2, "0")}`;
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#7D3CFF" />
      </View>
    );
  }

  if (qrCode) {
    return (
      <View style={styles.container}>
        <AppHeader
          title="QR Code de Desconto"
          subtitle={qrCode.loja_nome}
          showBack
        />

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* QR Code */}
          <View style={styles.qrContainer}>
            <View style={styles.qrCard}>
              <QRCode value={qrCode.codigo} size={250} />
            </View>

            {/* Desconto */}
            <View style={styles.descontoCard}>
              <Text style={styles.descontoLabel}>Desconto</Text>
              <Text style={styles.descontoValue}>{qrCode.desconto}%</Text>
            </View>

            {/* Timer */}
            <View
              style={[
                styles.timerCard,
                tempoRestante < 60 && styles.timerCardWarning,
              ]}
            >
              <Ionicons
                name="time"
                size={24}
                color={tempoRestante < 60 ? "#FF6B6B" : "#7D3CFF"}
              />
              <Text
                style={[
                  styles.timerText,
                  tempoRestante < 60 && styles.timerTextWarning,
                ]}
              >
                {formatarTempo(tempoRestante)}
              </Text>
            </View>
          </View>

          {/* Instruções */}
          <View style={styles.instructionsCard}>
            <Text style={styles.instructionsTitle}>📱 Como Usar</Text>
            <View style={styles.instructionsList}>
              <View style={styles.instructionItem}>
                <View style={styles.instructionNumber}>
                  <Text style={styles.instructionNumberText}>1</Text>
                </View>
                <Text style={styles.instructionText}>
                  Mostre este QR Code para o lojista
                </Text>
              </View>
              <View style={styles.instructionItem}>
                <View style={styles.instructionNumber}>
                  <Text style={styles.instructionNumberText}>2</Text>
                </View>
                <Text style={styles.instructionText}>
                  O lojista irá escanear o código
                </Text>
              </View>
              <View style={styles.instructionItem}>
                <View style={styles.instructionNumber}>
                  <Text style={styles.instructionNumberText}>3</Text>
                </View>
                <Text style={styles.instructionText}>
                  Receba {qrCode.desconto}% de desconto na compra!
                </Text>
              </View>
            </View>
          </View>

          {/* Botão Cancelar */}
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setQrCode(null)}
          >
            <Text style={styles.cancelButtonText}>Cancelar QR Code</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader
        title="Gerar QR Code"
        subtitle="Escolha uma loja para desconto"
        showBack
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Lojas Próximas */}
        <View style={styles.lojasContainer}>
          {lojas.map((loja) => (
            <TouchableOpacity
              key={loja.id}
              style={styles.lojaCard}
              onPress={() => gerarQRCode(loja)}
            >
              <View style={styles.lojaIcon}>
                <Ionicons name="storefront" size={32} color="#7D3CFF" />
              </View>
              <View style={styles.lojaInfo}>
                <Text style={styles.lojaNome}>{loja.nome}</Text>
                <View style={styles.lojaDetails}>
                  <View style={styles.lojaDetail}>
                    <Ionicons name="pricetag" size={16} color="#27C46E" />
                    <Text style={styles.lojaDetailText}>
                      {loja.desconto_percentual}% OFF
                    </Text>
                  </View>
                  <View style={styles.lojaDetail}>
                    <Ionicons name="location" size={16} color="#999" />
                    <Text style={styles.lojaDetailText}>
                      {loja.distancia} km
                    </Text>
                  </View>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={24} color="#999" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Informações */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={24} color="#7D3CFF" />
          <Text style={styles.infoText}>
            O QR Code é válido por 5 minutos e pode ser usado apenas uma vez. Gere um novo código para cada compra.
          </Text>
        </View>
      </ScrollView>
      <BottomTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  qrContainer: {
    alignItems: "center",
    gap: 20,
  },
  qrCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  descontoCard: {
    backgroundColor: "#27C46E",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: "center",
  },
  descontoLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFF",
    opacity: 0.9,
  },
  descontoValue: {
    fontSize: 48,
    fontWeight: "700",
    color: "#FFF",
  },
  timerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F5F0FF",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  timerCardWarning: {
    backgroundColor: "#FFE5E5",
  },
  timerText: {
    fontSize: 24,
    fontWeight: "700",
    color: "#7D3CFF",
  },
  timerTextWarning: {
    color: "#FF6B6B",
  },
  instructionsCard: {
    backgroundColor: "#F8F9FA",
    borderRadius: 16,
    padding: 20,
    marginTop: 24,
  },
  instructionsTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginBottom: 16,
  },
  instructionsList: {
    gap: 16,
  },
  instructionItem: {
    flexDirection: "row",
    gap: 12,
  },
  instructionNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#7D3CFF",
    alignItems: "center",
    justifyContent: "center",
  },
  instructionNumberText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFF",
  },
  instructionText: {
    flex: 1,
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
    paddingTop: 4,
  },
  cancelButton: {
    backgroundColor: "#FF6B6B",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 24,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  lojasContainer: {
    gap: 16,
  },
  lojaCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    gap: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  lojaIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#F5F0FF",
    alignItems: "center",
    justifyContent: "center",
  },
  lojaInfo: {
    flex: 1,
    gap: 8,
  },
  lojaNome: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  lojaDetails: {
    flexDirection: "row",
    gap: 16,
  },
  lojaDetail: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  lojaDetailText: {
    fontSize: 14,
    color: "#666",
  },
  infoCard: {
    flexDirection: "row",
    backgroundColor: "#F5F0FF",
    borderRadius: 12,
    padding: 16,
    gap: 12,
    marginTop: 24,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: "#666",
    lineHeight: 20,
  },
});
