// ============================================================================
// INTEGRAÇÃO: SISTEMA DE ELO PARA DUPLAS EM AMISTOSOS
// ============================================================================

import { supabase } from "../lib/supabase";

// ============================================================================
// 1. FUNÇÃO PARA CALCULAR ELO MÉDIO DA DUPLA
// ============================================================================

export async function calcularEloDupla(jogador1Id: string, jogador2Id: string): Promise<number> {
  try {
    // Buscar ELO dos dois jogadores
    const { data: profiles, error } = await supabase
      .from("profiles")
      .select("id, elo_rating")
      .in("id", [jogador1Id, jogador2Id]);

    if (error) {
      console.error("Erro ao buscar ELO dos jogadores:", error);
      return 1200; // ELO padrão
    }

    if (!profiles || profiles.length < 2) {
      console.warn("Não foram encontrados ambos os jogadores");
      return 1200;
    }

    const elo1 = profiles[0]?.elo_rating || 1200;
    const elo2 = profiles[1]?.elo_rating || 1200;

    // Calcular ELO médio
    const eloDupla = Math.round((elo1 + elo2) / 2);

    return eloDupla;
  } catch (error) {
    console.error("Erro ao calcular ELO da dupla:", error);
    return 1200;
  }
}

// ============================================================================
// 2. FUNÇÃO PARA APLICAR FÓRMULA ELO PARA DUPLAS
// ============================================================================

export async function aplicarFormulaEloDuplas(
  dupla1Jogador1Id: string,
  dupla1Jogador2Id: string,
  dupla2Jogador1Id: string,
  dupla2Jogador2Id: string,
  vencedor: "dupla_1" | "dupla_2",
  tipo: "amistoso" | "ranking" | "torneio" = "amistoso"
): Promise<{
  sucesso: boolean;
  mudancaDupla1: number;
  mudancaDupla2: number;
  novoEloDupla1: number;
  novoEloDupla2: number;
  erro?: string;
}> {
  try {
    // 1. Calcular ELO médio de cada dupla
    const eloDupla1Antes = await calcularEloDupla(dupla1Jogador1Id, dupla1Jogador2Id);
    const eloDupla2Antes = await calcularEloDupla(dupla2Jogador1Id, dupla2Jogador2Id);

    console.log(`Dupla 1 ELO: ${eloDupla1Antes}, Dupla 2 ELO: ${eloDupla2Antes}`);

    // 2. Chamar função SQL para calcular novo ELO
    const { data, error } = await supabase.rpc("atualizar_elo_duplas", {
      p_dupla_1_jogador_a_id: dupla1Jogador1Id,
      p_dupla_1_jogador_b_id: dupla1Jogador2Id,
      p_dupla_2_jogador_a_id: dupla2Jogador1Id,
      p_dupla_2_jogador_b_id: dupla2Jogador2Id,
      p_elo_dupla_1_antes: eloDupla1Antes,
      p_elo_dupla_2_antes: eloDupla2Antes,
      p_vencedor: vencedor,
    });

    if (error) {
      console.error("Erro ao aplicar fórmula ELO:", error);
      return {
        sucesso: false,
        mudancaDupla1: 0,
        mudancaDupla2: 0,
        novoEloDupla1: eloDupla1Antes,
        novoEloDupla2: eloDupla2Antes,
        erro: error.message,
      };
    }

    const resultado = data;

    // 3. Registrar partida na tabela partidas_duplas
    const { error: insertError } = await supabase.from("partidas_duplas").insert({
      tipo: tipo,
      dupla_1_jogador_a_id: dupla1Jogador1Id,
      dupla_1_jogador_b_id: dupla1Jogador2Id,
      elo_dupla_1_antes: eloDupla1Antes,
      elo_dupla_1_depois: resultado.novo_elo_dupla_1,
      dupla_2_jogador_a_id: dupla2Jogador1Id,
      dupla_2_jogador_b_id: dupla2Jogador2Id,
      elo_dupla_2_antes: eloDupla2Antes,
      elo_dupla_2_depois: resultado.novo_elo_dupla_2,
      vencedor: vencedor,
    });

    if (insertError) {
      console.error("Erro ao registrar partida em partidas_duplas:", insertError);
    }

    // 4. Registrar histórico de ELO para cada jogador
    const historicoInserts = [
      {
        jogador_id: dupla1Jogador1Id,
        elo_antes: (await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", dupla1Jogador1Id)
          .single()).data?.elo_rating || 1200,
        elo_depois: (await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", dupla1Jogador1Id)
          .single()).data?.elo_rating || 1200,
        mudanca: resultado.mudanca_dupla_1,
        partida_dupla_id: (await supabase
          .from("partidas_duplas")
          .select("id")
          .order("created_at", { ascending: false })
          .limit(1)
          .single()).data?.id,
        tipo_partida: tipo,
      },
      {
        jogador_id: dupla1Jogador2Id,
        elo_antes: (await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", dupla1Jogador2Id)
          .single()).data?.elo_rating || 1200,
        elo_depois: (await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", dupla1Jogador2Id)
          .single()).data?.elo_rating || 1200,
        mudanca: resultado.mudanca_dupla_1,
        partida_dupla_id: (await supabase
          .from("partidas_duplas")
          .select("id")
          .order("created_at", { ascending: false })
          .limit(1)
          .single()).data?.id,
        tipo_partida: tipo,
      },
      {
        jogador_id: dupla2Jogador1Id,
        elo_antes: (await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", dupla2Jogador1Id)
          .single()).data?.elo_rating || 1200,
        elo_depois: (await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", dupla2Jogador1Id)
          .single()).data?.elo_rating || 1200,
        mudanca: resultado.mudanca_dupla_2,
        partida_dupla_id: (await supabase
          .from("partidas_duplas")
          .select("id")
          .order("created_at", { ascending: false })
          .limit(1)
          .single()).data?.id,
        tipo_partida: tipo,
      },
      {
        jogador_id: dupla2Jogador2Id,
        elo_antes: (await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", dupla2Jogador2Id)
          .single()).data?.elo_rating || 1200,
        elo_depois: (await supabase
          .from("profiles")
          .select("elo_rating")
          .eq("id", dupla2Jogador2Id)
          .single()).data?.elo_rating || 1200,
        mudanca: resultado.mudanca_dupla_2,
        partida_dupla_id: (await supabase
          .from("partidas_duplas")
          .select("id")
          .order("created_at", { ascending: false })
          .limit(1)
          .single()).data?.id,
        tipo_partida: tipo,
      },
    ];

    const { error: historicoError } = await supabase
      .from("elo_historico_duplas")
      .insert(historicoInserts);

    if (historicoError) {
      console.error("Erro ao registrar histórico de ELO:", historicoError);
    }

    return {
      sucesso: true,
      mudancaDupla1: resultado.mudanca_dupla_1,
      mudancaDupla2: resultado.mudanca_dupla_2,
      novoEloDupla1: resultado.novo_elo_dupla_1,
      novoEloDupla2: resultado.novo_elo_dupla_2,
    };
  } catch (error) {
    console.error("Erro na aplicação da fórmula ELO:", error);
    return {
      sucesso: false,
      mudancaDupla1: 0,
      mudancaDupla2: 0,
      novoEloDupla1: 0,
      novoEloDupla2: 0,
      erro: String(error),
    };
  }
}

// ============================================================================
// 3. FUNÇÃO PARA CONFIRMAR PARTIDA EM DUPLAS COM ELO
// ============================================================================

export async function confirmarPartidaDuplasComElo(
  matchId: string,
  confirmadoPor: string
): Promise<{
  sucesso: boolean;
  mensagem: string;
  eloAtualizado?: {
    mudancaDupla1: number;
    mudancaDupla2: number;
    novoEloDupla1: number;
    novoEloDupla2: number;
  };
}> {
  try {
    // 1. Buscar dados da partida
    const { data: match, error: matchError } = await supabase
      .from("matches")
      .select("*")
      .eq("id", matchId)
      .single();

    if (matchError || !match) {
      return {
        sucesso: false,
        mensagem: "Partida não encontrada",
      };
    }

    // Verificar se é duplas
    if (match.modalidade !== "duplas") {
      return {
        sucesso: false,
        mensagem: "Esta partida não é de duplas",
      };
    }

    // 2. Atualizar status da partida
    const { error: updateError } = await supabase
      .from("matches")
      .update({
        status: "confirmed",
        confirmado_por: confirmadoPor,
        data_confirmacao: new Date().toISOString(),
      })
      .eq("id", matchId);

    if (updateError) {
      return {
        sucesso: false,
        mensagem: "Erro ao confirmar partida",
      };
    }

    // 3. Aplicar fórmula ELO para duplas
    const vencedor =
      match.winner_id === match.player1_id ? "dupla_1" : "dupla_2";

    const eloResult = await aplicarFormulaEloDuplas(
      match.player1_id, // Dupla 1 - Jogador 1
      match.parceiro_id, // Dupla 1 - Jogador 2
      match.player2_id, // Dupla 2 - Jogador 1
      match.jogador3_id, // Dupla 2 - Jogador 2
      vencedor,
      "amistoso"
    );

    if (!eloResult.sucesso) {
      return {
        sucesso: false,
        mensagem: `Partida confirmada, mas erro ao atualizar ELO: ${eloResult.erro}`,
      };
    }

    return {
      sucesso: true,
      mensagem: "Partida confirmada e ELO atualizado com sucesso!",
      eloAtualizado: {
        mudancaDupla1: eloResult.mudancaDupla1,
        mudancaDupla2: eloResult.mudancaDupla2,
        novoEloDupla1: eloResult.novoEloDupla1,
        novoEloDupla2: eloResult.novoEloDupla2,
      },
    };
  } catch (error) {
    console.error("Erro ao confirmar partida com ELO:", error);
    return {
      sucesso: false,
      mensagem: `Erro: ${String(error)}`,
    };
  }
}

// ============================================================================
// 4. FUNÇÃO PARA OBTER HISTÓRICO DE PARTIDAS EM DUPLAS
// ============================================================================

export async function obterHistoricoPartidasDuplas(
  jogadorId: string,
  limite: number = 10
): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .from("historico_partidas_duplas")
      .select("*")
      .or(
        `dupla_1_jogador_a=${jogadorId},dupla_1_jogador_b=${jogadorId},dupla_2_jogador_a=${jogadorId},dupla_2_jogador_b=${jogadorId}`
      )
      .order("created_at", { ascending: false })
      .limit(limite);

    if (error) {
      console.error("Erro ao buscar histórico:", error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error("Erro em obterHistoricoPartidasDuplas:", error);
    return [];
  }
}

// ============================================================================
// 5. FUNÇÃO PARA OBTER RANKING DE DUPLAS
// ============================================================================

export async function obterRankingDuplas(limite: number = 20): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .from("ranking_duplas")
      .select("*")
      .order("elo_dupla", { ascending: false })
      .limit(limite);

    if (error) {
      console.error("Erro ao buscar ranking:", error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error("Erro em obterRankingDuplas:", error);
    return [];
  }
}

// ============================================================================
// EXEMPLO DE USO NO ARQUIVO DE AMISTOSOS
// ============================================================================

/*
// NO ARQUIVO: app/amistosos.tsx
// DENTRO DA FUNÇÃO: saveMatch()

// Após salvar a partida em duplas, adicione:

if (matchMode === "duplas" && savedMatch) {
  // Determinar vencedor
  const vencedor = winner === "Você" ? "dupla_1" : "dupla_2";
  
  // Aplicar fórmula ELO para duplas
  const eloResult = await aplicarFormulaEloDuplas(
    user.id, // Dupla 1 - Jogador 1
    selectedPartner!.id, // Dupla 1 - Jogador 2
    selectedOpponent1!.id, // Dupla 2 - Jogador 1
    selectedOpponent2!.id, // Dupla 2 - Jogador 2
    vencedor,
    "amistoso"
  );
  
  if (eloResult.sucesso) {
    console.log(`ELO Dupla 1: +${eloResult.mudancaDupla1} (novo: ${eloResult.novoEloDupla1})`);
    console.log(`ELO Dupla 2: ${eloResult.mudancaDupla2} (novo: ${eloResult.novoEloDupla2})`);
  }
}
*/

// ============================================================================
// FIM DA INTEGRAÇÃO
// ============================================================================
