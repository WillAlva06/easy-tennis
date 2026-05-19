// services/AlunoService.ts
import { supabase } from "@/lib/supabase";

export interface Aluno {
  id: string;
  professor_id: string;
  nome: string;
  email: string;
  telefone?: string;
  tipo_plano: "individual" | "dupla" | "trio" | "quarteto";
  data_inicio: string;
  data_fim?: string;
  ativo: boolean;
  notas?: string;
  created_at: string;
  updated_at: string;
}

export interface AlunoComDetalhes extends Aluno {
  total_aulas: number;
  proxima_aula?: string;
  status_pagamento: "em_dia" | "atrasado" | "pendente";
}

export class AlunoService {
  /**
   * Listar todos os alunos do professor
   */
  static async listarAlunos(professorId: string): Promise<Aluno[]> {
    try {
      const { data, error } = await supabase
        .from("professor_alunos")
        .select("*")
        .eq("professor_id", professorId)
        .eq("ativo", true)
        .order("nome", { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Erro ao listar alunos:", error);
      return [];
    }
  }

  /**
   * Obter aluno por ID
   */
  static async obterAluno(alunoId: string): Promise<Aluno | null> {
    try {
      const { data, error } = await supabase
        .from("professor_alunos")
        .select("*")
        .eq("id", alunoId)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data || null;
    } catch (error) {
      console.error("Erro ao obter aluno:", error);
      return null;
    }
  }

  /**
   * Criar novo aluno
   */
  static async criarAluno(
    professorId: string,
    nome: string,
    email: string,
    tipoPlano: "individual" | "dupla" | "trio" | "quarteto",
    telefone?: string,
    notas?: string
  ): Promise<Aluno | null> {
    try {
      const { data, error } = await supabase
        .from("professor_alunos")
        .insert({
          professor_id: professorId,
          nome,
          email,
          telefone,
          tipo_plano: tipoPlano,
          data_inicio: new Date().toISOString(),
          ativo: true,
          notas,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao criar aluno:", error);
      throw error;
    }
  }

  /**
   * Atualizar aluno
   */
  static async atualizarAluno(
    alunoId: string,
    dados: Partial<Aluno>
  ): Promise<Aluno | null> {
    try {
      const { data, error } = await supabase
        .from("professor_alunos")
        .update({
          ...dados,
          updated_at: new Date().toISOString(),
        })
        .eq("id", alunoId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Erro ao atualizar aluno:", error);
      throw error;
    }
  }

  /**
   * Deletar aluno (soft delete)
   */
  static async deletarAluno(alunoId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from("professor_alunos")
        .update({
          ativo: false,
          updated_at: new Date().toISOString(),
        })
        .eq("id", alunoId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error("Erro ao deletar aluno:", error);
      return false;
    }
  }

  /**
   * Contar alunos ativos
   */
  static async contarAlunos(professorId: string): Promise<number> {
    try {
      const { count, error } = await supabase
        .from("professor_alunos")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", professorId)
        .eq("ativo", true);

      if (error) throw error;
      return count || 0;
    } catch (error) {
      console.error("Erro ao contar alunos:", error);
      return 0;
    }
  }

  /**
   * Listar alunos por tipo de plano
   */
  static async listarPorTipoPlano(
    professorId: string,
    tipoPlano: "individual" | "dupla" | "trio" | "quarteto"
  ): Promise<Aluno[]> {
    try {
      const { data, error } = await supabase
        .from("professor_alunos")
        .select("*")
        .eq("professor_id", professorId)
        .eq("tipo_plano", tipoPlano)
        .eq("ativo", true)
        .order("nome", { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Erro ao listar alunos por tipo:", error);
      return [];
    }
  }

  /**
   * Obter alunos com detalhes (total de aulas, próxima aula, etc)
   */
  static async listarAlunosComDetalhes(
    professorId: string
  ): Promise<AlunoComDetalhes[]> {
    try {
      const { data: alunos, error: alunosError } = await supabase
        .from("professor_alunos")
        .select("*")
        .eq("professor_id", professorId)
        .eq("ativo", true)
        .order("nome", { ascending: true });

      if (alunosError) throw alunosError;

      // Enriquecer com detalhes de aulas
      const alunosComDetalhes = await Promise.all(
        (alunos || []).map(async (aluno) => {
          const { count: totalAulas } = await supabase
            .from("professor_aulas")
            .select("*", { count: "exact", head: true })
            .eq("aluno_id", aluno.id)
            .eq("status", "concluida");

          const { data: proximaAula } = await supabase
            .from("professor_aulas")
            .select("data, horario")
            .eq("aluno_id", aluno.id)
            .eq("status", "agendada")
            .order("data", { ascending: true })
            .limit(1)
            .single();

          return {
            ...aluno,
            total_aulas: totalAulas || 0,
            proxima_aula: proximaAula
              ? `${proximaAula.data} ${proximaAula.horario}`
              : undefined,
            status_pagamento: "em_dia" as const,
          };
        })
      );

      return alunosComDetalhes;
    } catch (error) {
      console.error("Erro ao listar alunos com detalhes:", error);
      return [];
    }
  }

  /**
   * Buscar aluno por email
   */
  static async buscarPorEmail(
    professorId: string,
    email: string
  ): Promise<Aluno | null> {
    try {
      const { data, error } = await supabase
        .from("professor_alunos")
        .select("*")
        .eq("professor_id", professorId)
        .eq("email", email)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data || null;
    } catch (error) {
      console.error("Erro ao buscar aluno por email:", error);
      return null;
    }
  }

  /**
   * Atualizar tipo de plano do aluno
   */
  static async atualizarTipoPlano(
    alunoId: string,
    novoTipo: "individual" | "dupla" | "trio" | "quarteto"
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from("professor_alunos")
        .update({
          tipo_plano: novoTipo,
          updated_at: new Date().toISOString(),
        })
        .eq("id", alunoId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error("Erro ao atualizar tipo de plano:", error);
      return false;
    }
  }

  /**
   * Obter estatísticas de alunos
   */
  static async obterEstatisticas(professorId: string) {
    try {
      const { count: totalAlunos } = await supabase
        .from("professor_alunos")
        .select("*", { count: "exact", head: true })
        .eq("professor_id", professorId)
        .eq("ativo", true);

      const { data: alunosPorTipo } = await supabase
        .from("professor_alunos")
        .select("tipo_plano")
        .eq("professor_id", professorId)
        .eq("ativo", true);

      const contagem = {
        individual: 0,
        dupla: 0,
        trio: 0,
        quarteto: 0,
      };

      (alunosPorTipo || []).forEach((aluno: any) => {
        contagem[aluno.tipo_plano as keyof typeof contagem]++;
      });

      return {
        total: totalAlunos || 0,
        por_tipo: contagem,
      };
    } catch (error) {
      console.error("Erro ao obter estatísticas:", error);
      return { total: 0, por_tipo: { individual: 0, dupla: 0, trio: 0, quarteto: 0 } };
    }
  }
}
