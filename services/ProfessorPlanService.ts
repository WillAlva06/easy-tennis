// services/ProfessorPlanService.ts - CORRIGIDO COM TABELAS REAIS
import { supabase } from "@/lib/supabase";

export interface Commission {
  id: string;
  professor_id: string;
  usuario_id: string;
  referral_id?: string;
  valor_original: number;
  valor_comissao: number;
  percentual_comissao: number;
  tipo_plano: string;
  mes_referencia: number;
  ano_referencia: number;
  status: "pendente" | "pago" | "cancelado";
  data_processamento?: string;
  data_pagamento?: string;
  stripe_transfer_id?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProfessorPlan {
  id: string;
  professor_id: string;
  plan_type: 'free' | "premium";
  data_inicio: string;
  data_expiracao?: string;
  ativo: boolean;
  created_at: string;
}

export interface Referral {
  id: string;
  professor_id: string;
  codigo: string;
  aluno_id?: string;
  status: "ativo" | "usado" | "expirado";
  data_criacao: string;
  data_expiracao: string;
  created_at: string;
}

export interface Withdrawal {
  id: string;
  professor_id: string;
  valor: number;
  status: "pendente" | "processando" | "concluido" | "cancelado";
  metodo: "stripe" | "pix" | "transferencia";
  data_solicitacao: string;
  data_processamento?: string;
  stripe_transfer_id?: string;
  created_at: string;
}

export interface ConviteLimite {
  id: string;
  professor_id: string;
  convites_aula_usados: number;
  clinicas_usadas: number;
  mes: number;
  ano: number;
  created_at: string;
}

export class ProfessorPlanService {
  /**
   * Obter plano do professor em professor_subscriptions
   */
  static async getProfessorPlan(professorId: string): Promise<ProfessorPlan | null> {
    try {
      const { data, error } = await supabase
        .from("professor_subscriptions")
        .select("*")
        .eq("professor_id", professorId)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data || null;
    } catch (error) {
      console.error("Erro ao buscar plano:", error);
      return null;
    }
  }

  static async createOrUpdatePlan(
    professorId: string,
    plan_type: 'free' | "premium",
    diasValidade: number = 30
  ) {
    try {
      const dataExpiracao = new Date();
      dataExpiracao.setDate(dataExpiracao.getDate() + diasValidade);

      const { data, error } = await supabase
        .from("professor_subscriptions")
        .insert({
          professor_id: professorId,
          plan_type: plan_type,
          data_inicio: new Date().toISOString(),
          data_expiracao: dataExpiracao.toISOString(),
          ativo: true,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao criar/atualizar plano:", error);
      throw error;
    }
  }

  static async getConvitesLimite(professorId: string): Promise<ConviteLimite | null> {
    try {
      const agora = new Date();
      const mesAtual = agora.getMonth() + 1;
      const anoAtual = agora.getFullYear();

      const { data, error } = await supabase
        .from("professor_convites_limite")
        .select("*")
        .eq("professor_id", professorId)
        .eq("mes", mesAtual)
        .eq("ano", anoAtual)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data || null;
    } catch (error) {
      console.error("Erro ao buscar limite de convites:", error);
      return null;
    }
  }

  static async incrementarConviteUsado(professorId: string, tipo: "aula" | "clinica") {
    try {
      const agora = new Date();
      const mesAtual = agora.getMonth() + 1;
      const anoAtual = agora.getFullYear();

      const { data: existing } = await supabase
        .from("professor_convites_limite")
        .select("*")
        .eq("professor_id", professorId)
        .eq("mes", mesAtual)
        .eq("ano", anoAtual)
        .single();

      if (existing) {
        const campo = tipo === "aula" ? "convites_aula_usados" : "clinicas_usadas";
        const { error } = await supabase
          .from("professor_convites_limite")
          .update({
            [campo]: (existing[campo] || 0) + 1,
          })
          .eq("id", existing.id);

        if (error) throw error;
      } else {
        const plan = await this.getProfessorPlan(professorId);
        const isPremium = plan?.plan_type === "premium";

        const novoRegistro = {
          professor_id: professorId,
          mes: mesAtual,
          ano: anoAtual,
          convites_aula_usados: tipo === "aula" ? 1 : 0,
          clinicas_usadas: tipo === "clinica" ? 1 : 0,
          convites_aula_limite: isPremium ? 10 : 2,
          clinicas_limite: isPremium ? 2 : 0,
        };

        const { error } = await supabase
          .from("professor_convites_limite")
          .insert(novoRegistro);

        if (error) throw error;
      }
    } catch (error) {
      console.error("Erro ao incrementar convite:", error);
    }
  }

  static async getCommissions(professorId: string): Promise<Commission[]> {
    try {
      const { data, error } = await supabase
        .from("professor_commissions")
        .select("*")
        .eq("professor_id", professorId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Erro ao buscar comissões:", error);
      return [];
    }
  }

  static async getSaldoComissoes(professorId: string): Promise<number> {
    try {
      const { data, error } = await supabase
        .from("professor_commissions")
        .select("valor_comissao")
        .eq("professor_id", professorId)
        .eq("status", "pendente");

      if (error) throw error;

      const total = data?.reduce((sum, item) => sum + (item.valor_comissao || 0), 0) || 0;
      return total;
    } catch (error) {
      console.error("Erro ao calcular saldo:", error);
      return 0;
    }
  }

  static async registrarComissao(
    professorId: string,
    usuarioId: string,
    valorOriginal: number,
    percentualComissao: number = 20,
    tipoPlano: string = "premium",
    referralId?: string
  ) {
    try {
      const mesAtual = new Date().getMonth() + 1;
      const anoAtual = new Date().getFullYear();
      const valorComissao = (valorOriginal * percentualComissao) / 100;

      const { data, error } = await supabase
        .from("professor_commissions")
        .insert({
          professor_id: professorId,
          usuario_id: usuarioId,
          referral_id: referralId,
          valor_original: valorOriginal,
          valor_comissao: valorComissao,
          percentual_comissao: percentualComissao,
          tipo_plano: tipoPlano,
          mes_referencia: mesAtual,
          ano_referencia: anoAtual,
          status: "pendente",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao registrar comissão:", error);
      throw error;
    }
  }

  static async getReferrals(professorId: string): Promise<Referral[]> {
    try {
      const { data, error } = await supabase
        .from("referral_codes")
        .select("*")
        .eq("professor_id", professorId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Erro ao buscar referrals:", error);
      return [];
    }
  }

  static async gerarCodigoReferencia(professorId: string): Promise<Referral> {
    try {
      const codigo = `PROF${professorId.substring(0, 8).toUpperCase()}${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const dataExpiracao = new Date();
      dataExpiracao.setDate(dataExpiracao.getDate() + 90);

      const { data, error } = await supabase
        .from("referral_codes")
        .insert({
          professor_id: professorId,
          codigo,
          status: "ativo",
          data_criacao: new Date().toISOString(),
          data_expiracao: dataExpiracao.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao gerar código:", error);
      throw error;
    }
  }

  static async getWithdrawals(professorId: string): Promise<Withdrawal[]> {
    try {
      const { data, error } = await supabase
        .from("professor_withdrawals")
        .select("*")
        .eq("professor_id", professorId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Erro ao buscar saques:", error);
      return [];
    }
  }

  static async solicitarSaque(
    professorId: string,
    valor: number,
    metodo: "stripe" | "pix" | "transferencia"
  ): Promise<Withdrawal> {
    try {
      if (valor < 20) {
        throw new Error("Saque mínimo é R$ 20,00");
      }

      const { data, error } = await supabase
        .from("professor_withdrawals")
        .insert({
          professor_id: professorId,
          valor,
          metodo,
          status: "pendente",
          data_solicitacao: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao solicitar saque:", error);
      throw error;
    }
  }

  static async getLimiteAlunos(professorId: string): Promise<number> {
    try {
      const plan = await this.getProfessorPlan(professorId);
      return plan?.plan_type === "premium" ? 999 : 5;
    } catch (error) {
      console.error("Erro ao buscar limite de alunos:", error);
      return 5;
    }
  }

  static async getLimiteConvites(professorId: string): Promise<number> {
    try {
      const plan = await this.getProfessorPlan(professorId);
      return plan?.plan_type === "premium" ? 10 : 3;
    } catch (error) {
      console.error("Erro ao buscar limite de convites:", error);
      return 3;
    }
  }

  static async podeAdicionarAluno(professorId: string, alunosAtuais: number): Promise<boolean> {
    try {
      const limite = await this.getLimiteAlunos(professorId);
      return alunosAtuais < limite;
    } catch (error) {
      console.error("Erro ao verificar limite de alunos:", error);
      return false;
    }
  }

  static async podeAdicionarConvite(professorId: string): Promise<boolean> {
    try {
      const limite = await this.getLimiteConvites(professorId);
      const limiteAtual = await this.getConvitesLimite(professorId);
      const usados = limiteAtual?.convites_aula_usados || 0;
      return usados < limite;
    } catch (error) {
      console.error("Erro ao verificar limite de convites:", error);
      return false;
    }
  }

  static async getAvailableBalance(professorId: string): Promise<number> {
    try {
      const saldoComissoes = await this.getSaldoComissoes(professorId);
      return saldoComissoes;
    } catch (error) {
      console.error("Erro ao obter saldo disponível:", error);
      return 0;
    }
  }

  static async getCurrentMonthCommissions(professorId: string): Promise<Commission[]> {
    try {
      const mesAtual = new Date().getMonth() + 1;
      const anoAtual = new Date().getFullYear();
      const comissoes = await this.getCommissions(professorId);
      
      return comissoes.filter((c) => {
        return c.mes_referencia === mesAtual && c.ano_referencia === anoAtual && c.status === "pendente";
      });
    } catch (error) {
      console.error("Erro ao buscar comissões do mês:", error);
      return [];
    }
  }

  static async getProfessorReferrals(professorId: string): Promise<Referral[]> {
    return this.getReferrals(professorId);
  }
}
