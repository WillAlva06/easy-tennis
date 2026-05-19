// services/StripeService.ts
// ✅ SERVIÇO DE STRIPE
// - Criar checkout para planos
// - Gerenciar subscriptions
// - Processar webhooks
// - Transferir comissões para professores

import { supabase } from '../lib/supabase';

export const StripeService = {
  // ============================================
  // CHECKOUT
  // ============================================

  /**
   * Criar sessão de checkout para plano do usuário
   */
  async createCheckoutSession(
    usuarioId: string,
    tipoPlano: 'mensal' | 'anual',
    referralCode?: string
  ): Promise<{ sessionId: string; url: string } | null> {
    try {
      // Chamar função Edge Function do Supabase
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/create-checkout-session`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            usuarioId,
            tipoPlano,
            referralCode,
          }),
        }
      );

      if (!response.ok) {
        console.error('❌ Erro ao criar checkout:', response.statusText);
        return null;
      }

      const data = await response.json();
      console.log('✅ Checkout criado:', data.sessionId);
      return {
        sessionId: data.sessionId,
        url: data.url,
      };
    } catch (error) {
      console.error('❌ Erro ao criar checkout:', error);
      return null;
    }
  },

  /**
   * Criar sessão de checkout para upgrade de professor
   */
  async createProfessorUpgradeCheckout(
    professorId: string,
    tipoPlano: 'mensal' | 'anual'
  ): Promise<{ sessionId: string; url: string } | null> {
    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/create-professor-checkout`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            professorId,
            tipoPlano,
          }),
        }
      );

      if (!response.ok) {
        console.error('❌ Erro ao criar checkout:', response.statusText);
        return null;
      }

      const data = await response.json();
      console.log('✅ Checkout de upgrade criado:', data.sessionId);
      return {
        sessionId: data.sessionId,
        url: data.url,
      };
    } catch (error) {
      console.error('❌ Erro ao criar checkout:', error);
      return null;
    }
  },

  // ============================================
  // WEBHOOK HANDLERS
  // ============================================

  /**
   * Processar webhook de checkout.session.completed
   * Chamado quando usuário completa o pagamento
   */
  async handleCheckoutCompleted(event: any): Promise<boolean> {
    try {
      const session = event.data.object;
      const usuarioId = session.metadata?.usuarioId;
      const tipoPlano = session.metadata?.tipoPlano;
      const referralCode = session.metadata?.referralCode;
      const stripeSubscriptionId = session.subscription;

      if (!usuarioId || !tipoPlano) {
        console.error('❌ Dados incompletos no webhook');
        return false;
      }

      // 1. Atualizar plano do usuário
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          plan_type: 'premium',
          stripe_customer_id: session.customer,
          stripe_subscription_id: stripeSubscriptionId,
        })
        .eq('id', usuarioId);

      if (updateError) {
        console.error('❌ Erro ao atualizar usuário:', updateError);
        return false;
      }

      // 2. Criar subscription no banco
      const { error: subError } = await supabase
        .from('professor_subscriptions')
        .insert({
          professor_id: usuarioId,
          plan_type: 'premium',
          status: 'active',
          periodo: tipoPlano,
          stripe_subscription_id: stripeSubscriptionId,
          valor_pago: session.amount_total / 100,
        });

      if (subError) {
        console.error('❌ Erro ao criar subscription:', subError);
        return false;
      }

      // 3. Se tem referral code, criar referral e comissão
      if (referralCode) {
        await this.handleReferralConversion(usuarioId, referralCode, tipoPlano);
      }

      console.log('✅ Checkout processado com sucesso!');
      return true;
    } catch (error) {
      console.error('❌ Erro ao processar checkout:', error);
      return false;
    }
  },

  /**
   * Processar webhook de customer.subscription.updated
   * Chamado quando subscription é renovada ou cancelada
   */
  async handleSubscriptionUpdated(event: any): Promise<boolean> {
    try {
      const subscription = event.data.object;
      const stripeSubscriptionId = subscription.id;
      const status = subscription.status;

      // Mapear status do Stripe para nosso status
      const novoStatus =
        status === 'active'
          ? 'active'
          : status === 'canceled'
            ? 'cancelled'
            : 'expired';

      // Atualizar subscription no banco
      const { error } = await supabase
        .from('professor_subscriptions')
        .update({
          status: novoStatus,
          data_renovacao: new Date(subscription.current_period_end * 1000).toISOString(),
        })
        .eq('stripe_subscription_id', stripeSubscriptionId);

      if (error) {
        console.error('❌ Erro ao atualizar subscription:', error);
        return false;
      }

      console.log('✅ Subscription atualizada:', novoStatus);
      return true;
    } catch (error) {
      console.error('❌ Erro ao processar subscription update:', error);
      return false;
    }
  },

  /**
   * Processar webhook de customer.subscription.deleted
   * Chamado quando subscription é cancelada
   */
  async handleSubscriptionDeleted(event: any): Promise<boolean> {
    try {
      const subscription = event.data.object;
      const stripeSubscriptionId = subscription.id;

      // Encontrar usuário e atualizar plano
      const { data: subData } = await supabase
        .from('professor_subscriptions')
        .select('professor_id')
        .eq('stripe_subscription_id', stripeSubscriptionId)
        .single();

      if (subData) {
        // Atualizar para free
        await supabase
          .from('profiles')
          .update({ plan_type: 'free' })
          .eq('id', subData.professor_id);

        // Marcar subscription como cancelada
        await supabase
          .from('professor_subscriptions')
          .update({
            status: 'cancelled',
            data_cancelamento: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', stripeSubscriptionId);
      }

      console.log('✅ Subscription deletada');
      return true;
    } catch (error) {
      console.error('❌ Erro ao processar subscription delete:', error);
      return false;
    }
  },

  // ============================================
  // REFERRAL HANDLING
  // ============================================

  /**
   * Processar conversão de referral
   */
  async handleReferralConversion(
    usuarioId: string,
    referralCode: string,
    tipoPlano: 'mensal' | 'anual'
  ): Promise<boolean> {
    try {
      // 1. Encontrar professor pelo código
      const { data: codeData } = await supabase
        .from('referral_codes')
        .select('professor_id')
        .eq('codigo_referencia', referralCode)
        .single();

      if (!codeData) {
        console.error('❌ Código de referência não encontrado');
        return false;
      }

      const professorId = codeData.professor_id;

      // 2. Criar referral
      const { error: refError } = await supabase
        .from('referrals')
        .insert({
          professor_id: professorId,
          usuario_referenciado_id: usuarioId,
          status: 'convertido',
          data_conversao: new Date().toISOString(),
          tipo_plano_comprado: tipoPlano,
        });

      if (refError) {
        console.error('❌ Erro ao criar referral:', refError);
        return false;
      }

      // 3. Atualizar contador de conversões
      const { data: conversionData } = await supabase
        .from('referral_codes')
        .select('conversoes')
        .eq('codigo_referencia', referralCode)
        .single();

      if (conversionData) {
        await supabase
          .from('referral_codes')
          .update({ conversoes: ((conversionData as any).conversoes || 0) + 1 })
          .eq('codigo_referencia', referralCode);
      }

      // 4. Calcular e criar comissão
      // Valor do plano (será obtido do Stripe)
      const valorPlano = tipoPlano === 'mensal' ? 19.9 : 179.1;

      await supabase.rpc('calcular_comissao', {
        professor_id: professorId,
        usuario_id: usuarioId,
        valor_plano: valorPlano,
        tipo_plano: tipoPlano,
      });

      console.log('✅ Referral convertido e comissão criada!');
      return true;
    } catch (error) {
      console.error('❌ Erro ao processar referral:', error);
      return false;
    }
  },

  // ============================================
  // STRIPE CONNECT (SAQUES)
  // ============================================

  /**
   * Conectar conta bancária do professor (Stripe Connect)
   */
  async createConnectAccount(professorId: string): Promise<string | null> {
    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/create-connect-account`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            professorId,
          }),
        }
      );

      if (!response.ok) {
        console.error('❌ Erro ao criar conta Connect:', response.statusText);
        return null;
      }

      const data = await response.json();
      console.log('✅ Conta Connect criada:', data.accountId);
      return data.accountId;
    } catch (error) {
      console.error('❌ Erro ao criar conta Connect:', error);
      return null;
    }
  },

  /**
   * Gerar link de onboarding do Stripe Connect
   */
  async getConnectOnboardingLink(professorId: string): Promise<string | null> {
    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/get-connect-onboarding-link`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            professorId,
          }),
        }
      );

      if (!response.ok) {
        console.error('❌ Erro ao gerar link:', response.statusText);
        return null;
      }

      const data = await response.json();
      console.log('✅ Link de onboarding gerado');
      return data.url;
    } catch (error) {
      console.error('❌ Erro ao gerar link:', error);
      return null;
    }
  },

  /**
   * Processar saque de comissões
   */
  async processWithdrawal(professorId: string, valor: number): Promise<boolean> {
    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/process-withdrawal`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            professorId,
            valor,
          }),
        }
      );

      if (!response.ok) {
        console.error('❌ Erro ao processar saque:', response.statusText);
        return false;
      }

      console.log('✅ Saque processado com sucesso!');
      return true;
    } catch (error) {
      console.error('❌ Erro ao processar saque:', error);
      return false;
    }
  },
};
