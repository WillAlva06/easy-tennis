// app/empresa/academia/ler-qr.tsx
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRouter, useFocusEffect } from "expo-router";
import { useEffect, useRef, useState, useCallback } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AppHeader from "../../../components/AppHeader";
import UpgradeModalAcademia from "../../../components/UpgradeModalAcademia";
import { supabase } from "../../../lib/supabase";

type ScanResult = {
  success: boolean;
  message: string;
  playerName?: string;
  xpGained?: number;
};

export default function LerQRScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const [resultado, setResultado] = useState<ScanResult | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [empresaTipo, setEmpresaTipo] = useState<string | null>(null);
  const [isPremium, setIsPremium] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // ✅ NOVO: useRef para flag síncrona (evita duplicação de XP)
  const isProcessingRef = useRef(false);

  useEffect(() => {
    loadEmpresaTipo();
  }, []);

  // ✅ BUG #2 CORRIGIDO: Recarregar perfil quando a página ganha foco
  useFocusEffect(
    useCallback(() => {
      loadEmpresaTipo();
    }, [])
  );

  async function loadEmpresaTipo() {
    try {
      setIsLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setIsLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      setEmpresaTipo(profile?.tipo_usuario || null);
      setIsPremium(profile?.plan_type === "premium" || profile?.plano === "premium");
    } catch (error) {
      console.error("Erro ao carregar tipo de empresa:", error);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleBarCodeScanned({ data }: { data: string }) {
    // ✅ PROTEÇÃO SÍNCRONA IMEDIATA: Se já está processando, ignora
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;

    if (!scanning) {
      isProcessingRef.current = false;
      return;
    }

    setScanning(false);

    try {
      // Parse do QR Code
      let qrPayload;
      try {
        qrPayload = JSON.parse(data);
      } catch {
        setResultado({
          success: false,
          message: "QR Code inválido",
        });
        setShowModal(true);
        return;
      }

      // Verificar se é QR Code de jogador
      if (qrPayload.type !== "player") {
        setResultado({
          success: false,
          message: "Este QR Code não é de um jogador",
        });
        setShowModal(true);
        return;
      }

      // Verificar se empresa está logada
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert("Erro", "Você precisa estar logado");
        setScanning(true);
        return;
      }

      // Buscar perfil da empresa
      const { data: empresaProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (!empresaProfile) {
        Alert.alert("Erro", "Perfil não encontrado");
        setScanning(true);
        return;
      }

      // Verificar se empresa é Premium (verifica ambos os campos)
      const empresaIsPremium = empresaProfile.plano === "premium" || empresaProfile.plan_type === "premium";
      
      if (!empresaIsPremium) {
        setShowUpgradeModal(true);
        setScanning(true);
        return;
      }

      // Verificar se jogador existe e é Premium
      const { data: jogadorProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", qrPayload.id)
        .single();

      if (!jogadorProfile) {
        setResultado({
          success: false,
          message: "Jogador não encontrado",
        });
        setShowModal(true);
        return;
      }

      // Verificar se jogador é Premium (verifica ambos os campos)
      const jogadorIsPremium = jogadorProfile.plano === "premium" || jogadorProfile.plan_type === "premium";
      
      if (!jogadorIsPremium) {
        setResultado({
          success: false,
          message: `${jogadorProfile.name} não é Premium`,
          playerName: jogadorProfile.name,
        });
        setShowModal(true);
        return;
      }

      // Definir XP baseado no tipo de empresa
      const xpMap: Record<string, number> = {
        loja: 50,
        academia: 50,
        professor: 25,
        servico: 25,
      };

      // Pegar tipo da empresa (tipo_empresa para empresas, tipo_usuario para outros)
      const empresaTipoAtual = empresaProfile.tipo_empresa || empresaProfile.tipo_usuario;
      const xpGanho = xpMap[empresaTipoAtual] || 0;

      if (xpGanho === 0) {
        setResultado({
          success: false,
          message: "Tipo de empresa não reconhecido",
        });
        setShowModal(true);
        return;
      }

      // Verificar se já validou hoje (evitar spam)
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);

      const { data: validacaoHoje } = await supabase
        .from("qr_validacoes")
        .select("*")
        .eq("usuario_id", qrPayload.id)
        .eq("loja_id", user.id)
        .gte("validated_at", hoje.toISOString())
        .single();

      if (validacaoHoje) {
        setResultado({
          success: false,
          message: `Você já validou o QR Code de ${jogadorProfile.name} hoje`,
          playerName: jogadorProfile.name,
        });
        setShowModal(true);
        return;
      }

      // Salvar validação
      const { error: insertError } = await supabase
        .from("qr_validacoes")
        .insert({
          usuario_id: qrPayload.id,
          loja_id: user.id,
          empresa_tipo: empresaTipoAtual,
          xp_ganho: xpGanho,
          validated_at: new Date().toISOString(),
        });

      if (insertError) {
        Alert.alert("Erro", "Não foi possível salvar a validação");
        setScanning(true);
        return;
      }

      // Atualizar XP do jogador
      const { error: xpError } = await supabase.rpc("add_xp", {
        p_user_id: qrPayload.id,
        p_xp: xpGanho,
      });

      if (xpError) {
        // Continuar mesmo com erro de XP
      }

      // Mensagens personalizadas por tipo de empresa
      const mensagensMap: Record<string, string> = {
        loja: `Compra validada! Você ganhou ${xpGanho} XP. Continue comprando em lojas parceiras!`,
        academia: `Reserva validada! Você ganhou ${xpGanho} XP. Continue reservando quadras!`,
        professor: `Aula validada! Você ganhou ${xpGanho} XP. Continue treinando com professores!`,
        servico: `Atendimento validado! Você ganhou ${xpGanho} XP. Continue cuidando da sua saúde!`,
      };

      const mensagemPersonalizada = mensagensMap[empresaTipoAtual] || `QR Code validado! Você ganhou ${xpGanho} XP!`;

      // Sucesso!
      setResultado({
        success: true,
        message: mensagemPersonalizada,
        playerName: jogadorProfile.name,
        xpGained: xpGanho,
      });
      setShowModal(true);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível processar o QR Code");
      setScanning(true);
    } finally {
      // ✅ IMPORTANTE: Resetar flag no finally para permitir próxima leitura
      isProcessingRef.current = false;
    }
  }

  function handleCloseModal() {
    setShowModal(false);
    setResultado(null);
    setScanning(true);
  }

  if (!permission) {
    return (
      <View style={styles.container}>
        <AppHeader title="Ler QR Code" showBack={true} showNotifications={false} />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <AppHeader title="Ler QR Code" showBack={true} showNotifications={false} />
        <View style={styles.centerContainer}>
          <Ionicons name="camera-outline" size={80} color="#9CA3AF" />
          <Text style={styles.permissionText}>
            Precisamos de permissão para usar a câmera
          </Text>
          <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
            <Text style={styles.permissionButtonText}>Permitir Câmera</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ✅ BUG #2 CORRIGIDO: Mostrar loading enquanto carrega o status premium
  if (isLoading) {
    return (
      <View style={styles.container}>
        <AppHeader title="Ler QR Code" showBack={true} showNotifications={false} />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#6D4AFF" />
        </View>
      </View>
    );
  }

  // ✅ NOVO: Se não é Premium, mostrar tela bloqueada
  if (!isPremium) {
    return (
      <View style={styles.container}>
        <AppHeader title="Ler QR Code" showBack={true} showNotifications={false} />
        <View style={styles.centerContainer}>
          <View style={styles.lockContainer}>
            <Ionicons name="lock-closed" size={80} color="#FFD700" />
            <Text style={styles.lockTitle}>Recurso Premium</Text>
            <Text style={styles.lockMessage}>
              A leitura de QR Code está disponível apenas no plano Premium
            </Text>
            <TouchableOpacity
              style={styles.unlockButton}
              onPress={() => setShowUpgradeModal(true)}
            >
              <Ionicons name="rocket" size={20} color="#FFF" />
              <Text style={styles.unlockButtonText}>Fazer Upgrade</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Modal de Upgrade */}
        <UpgradeModalAcademia
          visible={showUpgradeModal}
          onClose={() => setShowUpgradeModal(false)}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeader title="Ler QR Code" showBack={true} showNotifications={false} />
      <CameraView
        onBarcodeScanned={handleBarCodeScanned}
        barcodeScannerSettings={{
          barcodeTypes: ["qr"],
        }}
        style={styles.camera}
      >
        <View style={styles.overlay}>
          <View style={styles.scanFrame} />
          <Text style={styles.scanText}>Aponte para o QR Code</Text>
        </View>
      </CameraView>

      {/* Modal de Resultado */}
      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={handleCloseModal}
            >
              <Ionicons name="close" size={28} color="#6B7280" />
            </TouchableOpacity>

            {resultado && (
              <View style={styles.resultContainer}>
                <Ionicons
                  name={resultado.success ? "checkmark-circle" : "close-circle"}
                  size={80}
                  color={resultado.success ? "#10B981" : "#EF4444"}
                />
                <Text style={styles.resultMessage}>{resultado.message}</Text>

                {resultado.playerName && (
                  <Text style={styles.playerName}>{resultado.playerName}</Text>
                )}

                {resultado.xpGained && (
                  <View style={styles.xpContainer}>
                    <Ionicons name="star" size={20} color="#92400E" />
                    <Text style={styles.xpText}>+{resultado.xpGained} XP</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={handleCloseModal}
                >
                  <Text style={styles.closeButtonText}>Fechar</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Modal de Upgrade */}
      <UpgradeModalAcademia
        visible={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  scanFrame: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: "#6D4AFF",
    borderRadius: 12,
    backgroundColor: "transparent",
  },
  scanText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
    marginTop: 32,
  },
  lockContainer: {
    alignItems: "center",
    gap: 16,
  },
  lockTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1F2937",
  },
  lockMessage: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    paddingHorizontal: 24,
  },
  unlockButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  unlockButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  permissionText: {
    fontSize: 16,
    color: "#6B7280",
    marginVertical: 16,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  permissionButton: {
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  permissionButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalClose: {
    alignSelf: "flex-end",
    marginBottom: 16,
  },
  resultContainer: {
    alignItems: "center",
    gap: 16,
  },
  resultMessage: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    textAlign: "center",
  },
  playerName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  xpContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  xpText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#92400E",
  },
  closeButton: {
    backgroundColor: "#6D4AFF",
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  closeButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
