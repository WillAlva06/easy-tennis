import { useState } from "react";
import { Alert, Linking } from "react-native";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";

interface CreatePaymentParams {
  planType: "premium" | "premium_anual" | "loja" | "loja_anual" | "academia" | "academia_anual" | "professor" | "professor_anual" | "servico" | "servico_anual";
  amount: number;
}

interface PaymentResponse {
  init_point: string;
  payment_id: string;
}

export function usePayment() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  async function createPayment(params: CreatePaymentParams): Promise<PaymentResponse | null> {
    if (!user) {
      Alert.alert("Erro", "Você precisa estar logado para fazer uma assinatura.");
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      console.log("🔵 Iniciando criação de pagamento...");
      console.log("User ID:", user.id);
      console.log("Plan Type:", params.planType);
      console.log("Amount:", params.amount);

      const { data, error: functionError } = await supabase.functions.invoke(
        "create-payment",
        {
          body: {
            userId: user.id,
            planType: params.planType,
            amount: params.amount,
          },
        }
      );

      console.log("🔵 Resposta da Edge Function:");
      console.log("Data:", JSON.stringify(data, null, 2));
      
      if (functionError) {
        console.error("❌ Erro ao criar pagamento:", functionError);
        console.error("❌ Erro completo:", JSON.stringify(functionError, null, 2));
        
        // Tentar extrair a mensagem de erro do body
        let errorMessage = "Não foi possível criar o pagamento.";
        
        // Se houver contexto, tentar extrair o body
        if (functionError.context) {
          console.log("🔍 Contexto do erro:", JSON.stringify(functionError.context, null, 2));
          
          // Tentar ler o body da resposta
          try {
            const response = functionError.context;
            if (response && response._bodyInit) {
              // Tentar converter o blob para texto
              console.log("🔍 Tentando ler body do erro...");
              
              // Como não podemos ler o blob diretamente aqui, vamos mostrar o que temos
              errorMessage = `Erro ${response.status}: ${functionError.message || 'Bad Request'}`;
            }
          } catch (e) {
            console.error("Erro ao extrair body:", e);
          }
        }
        
        // Se data contém informações de erro
        if (data && data.error) {
          console.error("❌ Erro retornado pela função:", data.error);
          console.error("❌ Detalhes:", data.details);
          errorMessage = `${data.error}\n${data.details || ''}`;
        }
        
        Alert.alert(
          "Erro ao processar pagamento",
          errorMessage + "\n\nVerifique o console para mais detalhes."
        );
        setError(errorMessage);
        return null;
      }

      if (!data) {
        console.error("❌ Resposta vazia da Edge Function");
        Alert.alert(
          "Erro",
          "Resposta vazia do servidor. Tente novamente."
        );
        return null;
      }

      // Verificar se data contém erro mesmo sem functionError
      if (data.error) {
        console.error("❌ Erro na resposta:", data.error);
        console.error("❌ Detalhes:", data.details);
        Alert.alert(
          "Erro",
          `${data.error}\n${data.details || ''}`
        );
        return null;
      }

      if (!data.init_point) {
        console.error("❌ init_point não encontrado na resposta:", data);
        Alert.alert(
          "Erro",
          "Resposta inválida do servidor (falta init_point). Tente novamente."
        );
        return null;
      }

      console.log("✅ Pagamento criado com sucesso!");
      console.log("Init Point:", data.init_point);
      console.log("Payment ID:", data.payment_id);

      return data as PaymentResponse;
    } catch (err) {
      console.error("❌ Erro inesperado ao criar pagamento:", err);
      
      // Tentar extrair mais informações do erro
      if (err instanceof Error) {
        console.error("Mensagem:", err.message);
        console.error("Stack:", err.stack);
      }
      
      Alert.alert(
        "Erro",
        "Ocorreu um erro inesperado. Verifique sua conexão e tente novamente.\n\nDetalhes: " + 
        (err instanceof Error ? err.message : "Erro desconhecido")
      );
      setError(err instanceof Error ? err.message : "Erro desconhecido");
      return null;
    } finally {
      setLoading(false);
    }
  }

  async function openPayment(checkoutUrl: string): Promise<boolean> {
    try {
      console.log("🔵 Abrindo URL de pagamento:", checkoutUrl);
      
      const supported = await Linking.canOpenURL(checkoutUrl);

      if (!supported) {
        console.error("❌ URL não suportada:", checkoutUrl);
        Alert.alert(
          "Erro",
          "Não foi possível abrir o link de pagamento. Verifique se você tem um navegador instalado."
        );
        return false;
      }

      await Linking.openURL(checkoutUrl);
      console.log("✅ URL aberta com sucesso");
      return true;
    } catch (err) {
      console.error("❌ Erro ao abrir URL de pagamento:", err);
      Alert.alert(
        "Erro",
        "Não foi possível abrir o checkout. Tente novamente."
      );
      return false;
    }
  }

  async function checkPaymentStatus(paymentId: string): Promise<boolean> {
    try {
      console.log("🔵 Verificando status do pagamento:", paymentId);
      
      const { data, error: queryError } = await supabase
        .from("payments")
        .select("status")
        .eq("payment_id", paymentId)
        .single();

      if (queryError) {
        console.error("❌ Erro ao verificar status do pagamento:", queryError);
        return false;
      }

      console.log("🔵 Status do pagamento:", data?.status);
      return data?.status === "approved";
    } catch (err) {
      console.error("❌ Erro ao verificar pagamento:", err);
      return false;
    }
  }

  return {
    loading,
    error,
    createPayment,
    openPayment,
    checkPaymentStatus,
  };
}
