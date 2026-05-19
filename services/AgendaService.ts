// services/AgendaService.ts
import { supabase } from "@/lib/supabase";

export interface Aula {
  id: string;
  professor_id: string;
  aluno_id: string;
  data: string; // DATE
  data_aula?: string; // Alias para data
  horario: string; // TIME
  hora_inicio?: string; // Alias para horario
  hora_fim?: string; // Hora de fim (calculada: horario + duracao)
  duracao: number;
  preco: number;
  aluno_nome?: string; // Nome do aluno
  tipo_aula?: string; // Tipo de aula
  status: "agendada" | "confirmada" | "cancelada" | "concluida" | "realizada";
  notas?: string;
  created_at: string;
  updated_at: string;
}

export interface AulaComAluno extends Aula {
  aluno_nome?: string;
  aluno_categoria?: string;
  aluno_foto_url?: string;
  tipo_aula?: string;
}

export interface Disponibilidade {
  id: string;
  professor_id: string;
  dia_semana: number; // 0-6 (domingo-sábado)
  horario_inicio: string; // HH:MM:SS
  horario_fim: string; // HH:MM:SS
  ativo: boolean;
  created_at: string;
}

export interface PrecoAula {
  id: string;
  professor_id: string;
  categoria: string;
  tipo_aula: string; // "individual", "dupla", "grupo"
  preco: number;
  created_at: string;
}

export interface PagamentoAula {
  id: string;
  aula_id: string;
  professor_id: string;
  aluno_id: string;
  valor: number;
  status: "pendente" | "pago" | "cancelado";
  data_pagamento?: string;
  metodo_pagamento?: string;
  created_at: string;
}

export class AgendaService {
  /**
   * Obter todas as aulas do professor
   */
  static async getAulasProfessor(professorId: string, filtro?: "proximas" | "passadas" | "todas") {
    try {
      let query = supabase
        .from("professor_aulas")
        .select(`
          *,
          aluno:profiles!aluno_id(id, name, category, categoria, foto_url)
        `)
        .eq("professor_id", professorId);

      if (filtro === "proximas") {
        query = query.gte("data", new Date().toISOString().split("T")[0]);
      } else if (filtro === "passadas") {
        query = query.lt("data", new Date().toISOString().split("T")[0]);
      }

      query = query.order("data", { ascending: filtro !== "passadas" });

      const { data, error } = await query;
      if (error) throw error;

      return data as AulaComAluno[];
    } catch (error) {
      console.error("Erro ao buscar aulas:", error);
      throw error;
    }
  }

  /**
   * Agendar nova aula
   */
  static async agendarAula(
    professorId: string,
    alunoId: string,
    data: string,
    horario: string,
    duracao: number,
    preco: number,
    notas?: string
  ) {
    try {
      const { data: aula, error } = await supabase
        .from("professor_aulas")
        .insert({
          professor_id: professorId,
          aluno_id: alunoId,
          data,
          horario,
          duracao,
          preco,
          notas,
          status: "agendada",
        })
        .select()
        .single();

      if (error) throw error;

      // Criar pagamento pendente
      await this.criarPagamentoAula(professorId, aula.id, alunoId, preco);

      return aula;
    } catch (error) {
      console.error("Erro ao agendar aula:", error);
      throw error;
    }
  }

  /**
   * Atualizar status de aula
   */
  static async atualizarStatusAula(aulaId: string, status: Aula["status"]) {
    try {
      const { data, error } = await supabase
        .from("professor_aulas")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", aulaId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao atualizar aula:", error);
      throw error;
    }
  }

  /**
   * Cancelar aula
   */
  static async cancelarAula(aulaId: string) {
    try {
      await this.atualizarStatusAula(aulaId, "cancelada");

      // Atualizar pagamento para cancelado
      const { error } = await supabase
        .from("professor_pagamentos_aulas")
        .update({ status: "cancelado" })
        .eq("aula_id", aulaId);

      if (error) throw error;
    } catch (error) {
      console.error("Erro ao cancelar aula:", error);
      throw error;
    }
  }

  /**
   * Obter disponibilidade do professor
   */
  static async getDisponibilidade(professorId: string) {
    try {
      const { data, error } = await supabase
        .from("professor_disponibilidade")
        .select("*")
        .eq("professor_id", professorId)
        .eq("ativo", true)
        .order("dia_semana");

      if (error) throw error;
      return data as Disponibilidade[];
    } catch (error) {
      console.error("Erro ao buscar disponibilidade:", error);
      throw error;
    }
  }

  /**
   * Adicionar disponibilidade
   */
  static async adicionarDisponibilidade(
    professorId: string,
    diaSemana: number,
    horarioInicio: string,
    horarioFim: string
  ) {
    try {
      const { data, error } = await supabase
        .from("professor_disponibilidade")
        .insert({
          professor_id: professorId,
          dia_semana: diaSemana,
          horario_inicio: horarioInicio,
          horario_fim: horarioFim,
          ativo: true,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao adicionar disponibilidade:", error);
      throw error;
    }
  }

  /**
   * Remover disponibilidade
   */
  static async removerDisponibilidade(disponibilidadeId: string) {
    try {
      const { error } = await supabase
        .from("professor_disponibilidade")
        .update({ ativo: false })
        .eq("id", disponibilidadeId);

      if (error) throw error;
    } catch (error) {
      console.error("Erro ao remover disponibilidade:", error);
      throw error;
    }
  }

  /**
   * Obter preços de aulas
   */
  static async getPrecos(professorId: string) {
    try {
      const { data, error } = await supabase
        .from("professor_preco_aulas")
        .select("*")
        .eq("professor_id", professorId);

      if (error) throw error;
      return data as PrecoAula[];
    } catch (error) {
      console.error("Erro ao buscar preços:", error);
      throw error;
    }
  }

  /**
   * Definir preço de aula
   */
  static async definirPreco(
    professorId: string,
    categoria: string,
    tipoAula: string,
    preco: number
  ) {
    try {
      // Verificar se já existe
      const { data: existing } = await supabase
        .from("professor_preco_aulas")
        .select("id")
        .eq("professor_id", professorId)
        .eq("categoria", categoria)
        .eq("tipo_aula", tipoAula)
        .single();

      if (existing) {
        // Atualizar
        const { data, error } = await supabase
          .from("professor_preco_aulas")
          .update({ preco })
          .eq("id", existing.id)
          .select()
          .single();

        if (error) throw error;
        return data;
      } else {
        // Criar novo
        const { data, error } = await supabase
          .from("professor_preco_aulas")
          .insert({
            professor_id: professorId,
            categoria,
            tipo_aula: tipoAula,
            preco,
          })
          .select()
          .single();

        if (error) throw error;
        return data;
      }
    } catch (error) {
      console.error("Erro ao definir preço:", error);
      throw error;
    }
  }

  /**
   * Criar pagamento de aula
   */
  static async criarPagamentoAula(
    professorId: string,
    aulaId: string,
    alunoId: string,
    valor: number
  ) {
    try {
      const { data, error } = await supabase
        .from("professor_pagamentos_aulas")
        .insert({
          aula_id: aulaId,
          professor_id: professorId,
          aluno_id: alunoId,
          valor,
          status: "pendente",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao criar pagamento:", error);
      throw error;
    }
  }

  /**
   * Registrar pagamento de aula
   */
  static async registrarPagamentoAula(
    pagamentoId: string,
    metodoPagamento: string = "stripe"
  ) {
    try {
      const { data, error } = await supabase
        .from("professor_pagamentos_aulas")
        .update({
          status: "pago",
          data_pagamento: new Date().toISOString(),
          metodo_pagamento: metodoPagamento,
        })
        .eq("id", pagamentoId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao registrar pagamento:", error);
      throw error;
    }
  }

  /**
   * Obter histórico de pagamentos
   */
  static async getHistoricoPagamentos(professorId: string) {
    try {
      const { data, error } = await supabase
        .from("professor_pagamentos_aulas")
        .select(`
          *,
          aula:professor_aulas(data, horario, duracao, preco),
          aluno:profiles!aluno_id(id, name, foto_url)
        `)
        .eq("professor_id", professorId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as PagamentoAula[];
    } catch (error) {
      console.error("Erro ao buscar histórico de pagamentos:", error);
      throw error;
    }
  }

  /**
   * Obter total de aulas agendadas
   */
  static async getTotalAulas(professorId: string) {
    try {
      const { count, error } = await supabase
        .from("professor_aulas")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", professorId)
        .eq("status", "agendada");

      if (error) throw error;
      return count || 0;
    } catch (error) {
      console.error("Erro ao contar aulas:", error);
      throw error;
    }
  }

  /**
   * Obter receita total de aulas
   */
  static async getReceitaAulas(professorId: string) {
    try {
      const { data, error } = await supabase
        .from("professor_pagamentos_aulas")
        .select("valor")
        .eq("professor_id", professorId)
        .eq("status", "pago");

      if (error) throw error;

      const total = data?.reduce((sum, item) => sum + (item.valor || 0), 0) || 0;
      return total;
    } catch (error) {
      console.error("Erro ao calcular receita:", error);
      throw error;
    }
  }

  /**
   * Obter aulas de um período
   */
  static async obterAulasPeriodo(
    professorId: string,
    dataInicio: string,
    dataFim: string
  ) {
    try {
      const { data, error } = await supabase
        .from("professor_aulas")
        .select(`
          *,
          aluno:profiles!aluno_id(id, name, category, categoria, foto_url)
        `)
        .eq("professor_id", professorId)
        .gte("data", dataInicio)
        .lte("data", dataFim)
        .order("data", { ascending: true });

      if (error) throw error;
      return data as AulaComAluno[];
    } catch (error) {
      console.error("Erro ao buscar aulas do período:", error);
      throw error;
    }
  }

  /**
   * Obter aulas de um dia específico
   */
  static async obterAulasDia(professorId: string, data: string) {
    try {
      const { data: aulas, error } = await supabase
        .from("professor_aulas")
        .select(`
          *,
          aluno:profiles!aluno_id(id, name, category, categoria, foto_url)
        `)
        .eq("professor_id", professorId)
        .eq("data", data)
        .order("horario", { ascending: true });

      if (error) throw error;
      return aulas as AulaComAluno[];
    } catch (error) {
      console.error("Erro ao buscar aulas do dia:", error);
      throw error;
    }
  }

  /**
   * Criar aula (alias para agendarAula)
   */
  static async criarAula(
    professorId: string,
    alunoId: string,
    data: string,
    horario: string,
    duracao: number,
    preco: number,
    notas?: string
  ) {
    return this.agendarAula(professorId, alunoId, data, horario, duracao, preco, notas);
  }
}
