import { supabase } from "../lib/supabase";

export async function gerarChavasAdaptativo(
  torneioId: string,
  categoria: string,
  metodo: string,
  dataSelecionada: Date,
  horaInicio: Date,
  horaFim: Date,
  intervaloMinutos: number
) {
  const dataInicioStr = dataSelecionada.toISOString().split('T')[0];
  const horaInicioStr = `${horaInicio.getHours().toString().padStart(2, '0')}:${horaInicio.getMinutes().toString().padStart(2, '0')}:00`;
  const horaFimStr = `${horaFim.getHours().toString().padStart(2, '0')}:${horaFim.getMinutes().toString().padStart(2, '0')}:00`;

  try {
    if (metodo === "manual") {
      return await gerarChaveManual({
        torneioId,
        categoria,
        dataInicioStr,
        horaInicioStr,
        horaFimStr,
        intervaloMinutos,
      });
    }

    if (metodo === "elo") {
      return await gerarChaveAutomatica({
        torneioId,
        categoria,
        dataInicioStr,
        horaInicioStr,
        horaFimStr,
        intervaloMinutos,
      });
    }

    throw new Error(`Método inválido: ${metodo}`);
  } catch (erro: any) {
    console.error(`❌ Erro ao gerar chaves para ${categoria}:`, erro);
    throw erro;
  }
}

export async function gerarChaveManual({
  torneioId,
  categoria,
  dataInicioStr,
  horaInicioStr,
  horaFimStr,
  intervaloMinutos,
}: {
  torneioId: string;
  categoria: string;
  dataInicioStr: string;
  horaInicioStr: string;
  horaFimStr: string;
  intervaloMinutos: number;
}) {
  console.log(`🎯 MODO MANUAL INICIADO para ${categoria}`);

  console.log(`📥 Buscando posições manuais...`);
  const { data: posicoesManuais, error: selectError } = await supabase
    .from("partidas_torneio")
    .select("*")
    .eq("torneio_id", torneioId)
    .eq("categoria", categoria)
    .eq("tipo_partida", "input_manual")
    .order("posicao_chave", { ascending: true });

  if (selectError) {
    console.error(`❌ Erro ao buscar posições:`, selectError);
    throw selectError;
  }

  if (!posicoesManuais || posicoesManuais.length === 0) {
    throw new Error("Nenhuma posição manual encontrada. Monte a chave primeiro em 'Montar Chave Manual'");
  }

  console.log(`✅ ${posicoesManuais.length} posições manuais encontradas`);

  const posicoesUnicas = Object.values(
    posicoesManuais.reduce((acc: any, p: any) => {
      const key = `${p.posicao_chave}-${p.player1_id}-${p.player2_id}`;
      if (!acc[key]) {
        acc[key] = p;
      }
      return acc;
    }, {})
  );

  if (posicoesUnicas.length !== posicoesManuais.length) {
    console.warn(`⚠️ DUPLICACAO DETECTADA: ${posicoesManuais.length} registros → ${posicoesUnicas.length} unicos`);
  }

  const posicoesManuaisLimpas = posicoesUnicas as typeof posicoesManuais;

  const jogadores = new Set<string>();
  const posicoesPorJogador: Record<string, any> = {};

  for (const pos of posicoesManuaisLimpas) {
    if (pos.player1_id && pos.player1_name !== "Bye") {
      jogadores.add(pos.player1_id);
      posicoesPorJogador[pos.player1_id] = {
        id: pos.player1_id,
        nome: pos.player1_name,
        elo: 0,
        seed: pos.player1_seed,
      };
    }
    if (pos.player2_id && pos.player2_name !== "Bye") {
      jogadores.add(pos.player2_id);
      posicoesPorJogador[pos.player2_id] = {
        id: pos.player2_id,
        nome: pos.player2_name,
        elo: 0,
        seed: pos.player2_seed,
      };
    }
  }

  const numJogadores = jogadores.size;
  const proximaPotencia = Math.pow(2, Math.ceil(Math.log2(numJogadores)));
  const numByes = proximaPotencia - numJogadores;

  console.log(`📊 Estrutura: ${proximaPotencia} posições, ${numByes} byes`);

  const chave: any[] = new Array(proximaPotencia).fill(null);
  let posAtual = 0;

  for (const pos of posicoesManuaisLimpas) {
    if (pos.player1_id && pos.player1_name !== "Bye") {
      chave[posAtual] = posicoesPorJogador[pos.player1_id];
      posAtual++;
    } else if (pos.player1_name === "Bye") {
      chave[posAtual] = { id: "BYE", nome: "Bye", isBye: true, elo: 0 };
      posAtual++;
    }

    if (pos.player2_id && pos.player2_name !== "Bye") {
      chave[posAtual] = posicoesPorJogador[pos.player2_id];
      posAtual++;
    } else if (pos.player2_name === "Bye") {
      chave[posAtual] = { id: "BYE", nome: "Bye", isBye: true, elo: 0 };
      posAtual++;
    }
  }

  const numFases = Math.log2(proximaPotencia);
  const fases = ["oitavas", "quartas", "semis", "final"];
  const fasesUsadas = fases.slice(fases.length - numFases);

  console.log(`📋 Fases: ${fasesUsadas.join(" → ")}`);

  const partidas: any[] = [];
  let horaAtual = new Date(`${dataInicioStr}T${horaInicioStr}`);

  for (let f = 0; f < fasesUsadas.length; f++) {
    const fase = fasesUsadas[f];
    const numCards = Math.pow(2, numFases - f - 1);

    console.log(`📍 Fase ${f + 1}/${fasesUsadas.length}: ${fase} (${numCards} partidas)`);

    for (let i = 0; i < numCards; i++) {
      const posCard = i + 1;
      const posChaveP1 = i * 2;
      const posChaveP2 = i * 2 + 1;

      let p1 = f === 0 ? chave[posChaveP1] : null;
      let p2 = f === 0 ? chave[posChaveP2] : null;

      const temBye = p1?.id === "BYE" || p2?.id === "BYE";

      const player1Id = p1?.id === "BYE" ? null : p1?.id || null;
      const player1Name = p1?.id === "BYE" ? "Bye" : p1?.nome || "Aguardando";
      const player1Seed = p1?.id === "BYE" ? null : p1?.seed || null;

      const player2Id = p2?.id === "BYE" ? null : p2?.id || null;
      const player2Name = p2?.id === "BYE" ? "Bye" : p2?.nome || "Aguardando";
      const player2Seed = p2?.id === "BYE" ? null : p2?.seed || null;

      let vencedor = null;
      if (p1?.id === "BYE") {
        vencedor = p2?.id;
      } else if (p2?.id === "BYE") {
        vencedor = p1?.id;
      }

      partidas.push({
        torneio_id: torneioId,
        categoria,
        fase,
        posicao_chave: posCard,
        player1_id: player1Id,
        player1_name: player1Name,
        player1_seed: player1Seed,
        player2_id: player2Id,
        player2_name: player2Name,
        player2_seed: player2Seed,
        status: temBye ? "finalizada" : "pendente",
        vencedor_id: vencedor,
        data_hora: horaAtual.toISOString(),
        tipo_partida: "chave",
        modalidade: "simples",
        chave_tipo: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      if (f === 0 && !temBye) {
        horaAtual = new Date(horaAtual.getTime() + intervaloMinutos * 60000);
      }
    }
  }

  console.log(`⚙️ ${partidas.length} partidas geradas em memória`);

  console.log(`🎯 Promovendo vencedores de BYE em memória...`);

  partidas.filter(p => p.status === "finalizada").forEach(p => {
    const idxFase = fasesUsadas.indexOf(p.fase);
    const proxFase = fasesUsadas[idxFase + 1];

    if (proxFase) {
      const novaPosicao = Math.ceil(p.posicao_chave / 2);
      const destino = partidas.find(d => d.fase === proxFase && d.posicao_chave === novaPosicao);

      const ehImpar = p.posicao_chave % 2 !== 0;
      const campoId = ehImpar ? 'player1_id' : 'player2_id';
      const campoNome = ehImpar ? 'player1_name' : 'player2_name';
      const campoSeed = ehImpar ? 'player1_seed' : 'player2_seed';

      if (destino) {
        destino[campoId] = p.vencedor_id;
        destino[campoNome] = (p.player1_id === p.vencedor_id) ? p.player1_name : p.player2_name;
        
        const seedVencedor = p.vencedor_id === p.player1_id ? p.player1_seed : p.player2_seed;
        if (seedVencedor) {
          destino[campoSeed] = seedVencedor;
        }

        const nomeVencedor = (p.player1_id === p.vencedor_id) ? p.player1_name : p.player2_name;
        console.log(`✅ ${nomeVencedor} promovido para ${proxFase} card ${novaPosicao} (${campoId === 'player1_id' ? 'player1' : 'player2'}) com seed ${seedVencedor || 'nenhum'}`);
      }
    }
  });

  console.log(`📊 Partidas com BYE encontradas: ${partidas.filter(p => p.status === "finalizada").length}`);

  // ============================================
  // PASSO 6: DELETE - LIMPEZA POR ID
  // ============================================
  console.log(`🗑️ INICIANDO LIMPEZA DO BANCO...`);
  
  console.log(`🔍 Buscando IDs de partidas para deletar...`);
  const { data: todasPartidas, error: buscarError } = await supabase
    .from("partidas_torneio")
    .select("id")
    .eq("torneio_id", torneioId)
    .eq("categoria", categoria);

  if (buscarError) {
    console.error(`❌ Erro ao buscar partidas:`, buscarError);
    throw buscarError;
  }

  const todasPartidasList = todasPartidas || [];
  console.log(`📊 Encontradas ${todasPartidasList.length} partidas para deletar`);

  if (todasPartidasList.length > 0) {
    console.log(`🗑️ Deletando ${todasPartidasList.length} partidas por ID...`);
    
    for (let i = 0; i < todasPartidasList.length; i += 100) {
      const lote = todasPartidasList.slice(i, i + 100);
      const ids = lote.map((p: any) => p.id);
      
      console.log(`🗑️ Deletando lote ${Math.floor(i / 100) + 1}: ${ids.length} partidas`);
      
      const { error: deleteError } = await supabase
        .from("partidas_torneio")
        .delete()
        .in("id", ids);

      if (deleteError) {
        console.error(`❌ Erro ao deletar lote:`, deleteError);
        throw deleteError;
      }
      
      console.log(`✅ Lote deletado`);
    }
    
    console.log(`✅ Todas as ${todasPartidasList.length} partidas foram deletadas`);
  } else {
    console.log(`✅ Nenhuma partida para deletar`);
  }

  // ============================================
  // PASSO 7: VALIDAÇÃO PÓS-DELETE
  // ============================================
  console.log(`🔍 Validando limpeza...`);
  const { data: partidasAposDelete, error: checkAfterDeleteError } = await supabase
    .from("partidas_torneio")
    .select("id")
    .eq("torneio_id", torneioId)
    .eq("categoria", categoria);

  if (checkAfterDeleteError) {
    console.error(`❌ Erro ao validar:`, checkAfterDeleteError);
    throw checkAfterDeleteError;
  }

  const restantes = (partidasAposDelete || []).length;
  if (restantes > 0) {
    console.error(`❌ ERRO: ${restantes} partidas ainda existem após DELETE!`);
    throw new Error(`Falha ao deletar partidas. ${restantes} registros ainda existem.`);
  }

  console.log(`✅ Banco limpo com sucesso`);

  // ============================================
  // PASSO 8: INSERT
  // ============================================
  console.log(`💾 Inserindo ${partidas.length} partidas no banco...`);
  const { error: insertError } = await supabase
    .from("partidas_torneio")
    .insert(partidas);

  if (insertError) {
    console.error(`❌ Erro ao inserir partidas:`, insertError);
    throw insertError;
  }

  console.log(`✅ ${partidas.length} partidas inseridas com sucesso!`);

  // ============================================
  // PASSO 9: VALIDAÇÃO PÓS-INSERT
  // ============================================
  console.log(`🔍 Validando inserção...`);
  const { data: partidasAposInsert, error: checkAfterInsertError } = await supabase
    .from("partidas_torneio")
    .select("id")
    .eq("torneio_id", torneioId)
    .eq("categoria", categoria);

  if (checkAfterInsertError) {
    console.error(`❌ Erro ao validar inserção:`, checkAfterInsertError);
    throw checkAfterInsertError;
  }

  const totalInserido = (partidasAposInsert || []).length;
  console.log(`📊 Total de partidas no banco: ${totalInserido} (esperado: ${partidas.length})`);

  if (totalInserido !== partidas.length) {
    console.warn(`⚠️ AVISO: Esperava ${partidas.length} partidas, mas encontrou ${totalInserido}!`);
  }

  // ============================================
  // PASSO 10: SALVAR CONFIGURAÇÃO
  // ============================================
  console.log(`💾 Salvando configuração em torneio_chaves_config...`);

  const { data: { user } } = await supabase.auth.getUser();
  const userId = user?.id;

  const configData = {
    torneio_id: torneioId,
    categoria: categoria,
    data_inicio: dataInicioStr,
    hora_inicio: horaInicioStr,
    hora_termino: horaFimStr,
    intervalo_minutos: intervaloMinutos,
    metodo: "manual",
    chaves_geradas: true,
    gerado_em: new Date().toISOString(),
    gerado_por: userId || null
  };

  const { error: configError } = await supabase
    .from("torneio_chaves_config")
    .upsert(configData, { onConflict: "torneio_id,categoria" });

  if (configError) {
    console.error(`❌ Erro ao salvar configuração:`, configError);
    throw configError;
  }

  console.log(`✅ Configuração salva em torneio_chaves_config!`);

  return {
    sucesso: true,
    totalPartidas: partidas.length,
    mensagem: `${partidas.length} partidas geradas com sucesso no modo manual!`,
  };
}

async function gerarChaveAutomatica({
  torneioId,
  categoria,
  dataInicioStr,
  horaInicioStr,
  horaFimStr,
  intervaloMinutos,
}: {
  torneioId: string;
  categoria: string;
  dataInicioStr: string;
  horaInicioStr: string;
  horaFimStr: string;
  intervaloMinutos: number;
}) {
  console.log(`🎯 MODO AUTOMÁTICO (ELO) INICIADO para ${categoria}`);
  throw new Error("Modo automático não implementado ainda");
}
