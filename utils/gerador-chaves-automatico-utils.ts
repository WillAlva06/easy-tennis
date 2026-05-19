import { supabase } from "../lib/supabase";

// --- CONSTANTES E INTERFACES ---
const BYE_MARKER = { id: "BYE", nome: "BYE", isBye: true, elo: 0 };

// Posições oficiais ITF/ATP para Seeds em chaves de 8, 16, 32 e 64
// IMPORTANTE: Cada entrada tem EXATAMENTE o número de seeds para aquele tamanho
// 8 posições = 2 seeds
// 16 posições = 4 seeds
// 32 posições = 8 seeds
// 64 posições = 16 seeds
const MAPA_SEEDS: Record<number, number[]> = {
  8: [1, 8],                                          // 2 seeds
  16: [1, 16, 5, 12],                                 // 4 seeds (ITF Official)
  32: [1, 32, 9, 24, 5, 28, 13, 20],                  // 8 seeds
  64: [1, 64, 17, 48, 9, 56, 25, 40, 5, 60, 21, 44, 13, 52, 29, 36]  // 16 seeds
};

interface Jogador {
  id: string;
  nome: string;
  elo: number;
  tipo?: "simples" | "dupla";
  jogador1_id?: string;
  jogador1_nome?: string;
  jogador2_id?: string;
  jogador2_nome?: string;
}

// --- FUNÇÃO DE CÁLCULO DE ESTRUTURA ---
export function calcularEstruturaTorneio(totalJogadores: number) {
  const proximaPotenciaDE2 = Math.pow(2, Math.ceil(Math.log2(totalJogadores)));
  const numByes = proximaPotenciaDE2 - totalJogadores;
  
  // Regra: 25% da chave são seeds
  let numSeeds = 0;
  if (proximaPotenciaDE2 === 8) numSeeds = 2;
  else if (proximaPotenciaDE2 === 16) numSeeds = 4;
  else if (proximaPotenciaDE2 === 32) numSeeds = 8;
  else if (proximaPotenciaDE2 === 64) numSeeds = 16;
  else numSeeds = Math.floor(proximaPotenciaDE2 / 4);
  
  return {
    totalJogadores,
    proximaPotenciaDE2,
    totalPosicoes: proximaPotenciaDE2,
    numByes,
    numSeeds,
    numPreliminar: 0,
    fases: gerarNomesFases(proximaPotenciaDE2),
    partidasPorFase: calcularPartidasPorFase(proximaPotenciaDE2)
  };
}

function calcularPartidasPorFase(potencia: number): Record<string, number> {
  const resultado: Record<string, number> = {};
  let atual = potencia;
  const nomes: any = { 2: "final", 4: "semis", 8: "quartas", 16: "oitavas", 32: "32avos", 64: "64avos" };
  
  while (atual >= 2) {
    const nomeFase = nomes[atual] || `${atual}avos`;
    resultado[nomeFase] = atual / 2;
    atual /= 2;
  }
  
  return resultado;
}

function gerarNomesFases(potencia: number): string[] {
  const fases = [];
  let atual = potencia;
  const nomes: any = { 2: "final", 4: "semis", 8: "quartas", 16: "oitavas", 32: "32avos", 64: "64avos" };
  
  while (atual >= 2) {
    fases.push(nomes[atual] || `${atual}avos`);
    atual /= 2;
  }
  
  return fases;
}

// --- GERADOR DE CHAVE PROFISSIONAL (HÍBRIDO FINAL) ---
export async function gerarChavasAdaptativo(
  torneioId: string, 
  categoria: string, 
  metodo: string,
  dataSelecionada: Date,
  horaInicio: Date,
  horaFim: Date,
  intervaloMinutos: number
) {
  // Converter Date objects para strings para uso interno
  const dataInicioStr = dataSelecionada.toISOString().split('T')[0];
  const horaInicioStr = `${horaInicio.getHours().toString().padStart(2, '0')}:${horaInicio.getMinutes().toString().padStart(2, '0')}:00`;
  const horaFimStr = `${horaFim.getHours().toString().padStart(2, '0')}:${horaFim.getMinutes().toString().padStart(2, '0')}:00`;

  try {
    console.log(`🔍 Buscando jogadores: ${categoria}`);

    // 1. Buscar Inscritos
    const { data: inscritos } = await supabase
      .from("torneio_inscricoes")
      .select(`
        *,
        jogador:profiles!jogador_id(id, name, nome, foto_url, elo_rating, elo_duplas),
        parceiro:profiles!parceiro_id(id, name, nome, foto_url, elo_rating, elo_duplas)
      `)
      .eq("torneio_id", torneioId)
      .eq("categoria", categoria)
      .eq("status", "aprovada");

    if (!inscritos || inscritos.length < 2) {
      throw new Error("Mínimo de 2 jogadores necessário");
    }

    console.log(`✅ ${inscritos.length} inscrições encontradas`);

    // 2. Processar Jogadores (Simples ou Duplas)
    const isoDuplas = categoria.includes("duplas");
    let jogadores: Jogador[] = [];

    if (isoDuplas) {
      const duplasMap = new Map<string, any>();
      
      inscritos.forEach((inscrito: any) => {
        const jogador1 = inscrito.jogador;
        const jogador2 = inscrito.parceiro;
        
        if (jogador1?.id && jogador2?.id) {
          // CORRIGIDO: Usar apenas jogador1.id como chave (não concatenar com underscore)
          const duplaKey = [jogador1.id, jogador2.id].sort().join("_");
          
          if (!duplasMap.has(duplaKey)) {
            const mediaElo = ((jogador1?.elo_duplas || 0) + (jogador2?.elo_duplas || 0)) / 2;
            
            duplasMap.set(duplaKey, {
              id: jogador1.id, // CORRIGIDO: usar jogador1.id como id (é um UUID válido)
              nome: `${jogador1?.nome || "Jogador"} / ${jogador2?.nome || "Jogador"}`,
              elo: mediaElo,
              tipo: "dupla",
              jogador1_id: jogador1?.id,
              jogador1_nome: jogador1?.nome || "Jogador",
              jogador2_id: jogador2?.id,
              jogador2_nome: jogador2?.nome || "Jogador",
            });
          }
        }
      });

      jogadores = Array.from(duplasMap.values()).sort((a, b) => {
        if (b.elo !== a.elo) return b.elo - a.elo;
        return a.nome.localeCompare(b.nome);
      });
    } else {
      const jogadoresMap = new Map<string, any>();
      
      inscritos.forEach((inscrito: any) => {
        const jogador = inscrito.jogador;
        
        if (jogador && jogador.id && !jogadoresMap.has(jogador.id)) {
          jogadoresMap.set(jogador.id, {
            id: jogador.id,
            nome: jogador.nome || "Jogador",
            elo: jogador.elo_rating || 0,
            tipo: "simples"
          });
        }
      });

      jogadores = Array.from(jogadoresMap.values()).sort((a, b) => {
        if (b.elo !== a.elo) return b.elo - a.elo;
        return a.nome.localeCompare(b.nome);
      });
    }

    console.log(`✅ ${jogadores.length} jogadores/duplas encontrados`);

    const estrutura = calcularEstruturaTorneio(jogadores.length);
    console.log(`📊 Estrutura: ${estrutura.proximaPotenciaDE2} posições, ${estrutura.numSeeds} seeds, ${estrutura.numByes} byes`);
    console.log(`📋 Fases: ${estrutura.fases.join(" → ")}`);

    // --- LÓGICA DE DISTRIBUIÇÃO HÍBRIDA (FUNCIONA PARA TODOS OS CASOS) ---
    
    // 1. LIMPAR CHAVE
    const chave: any[] = new Array(estrutura.proximaPotenciaDE2).fill(null);

    // 2. IDENTIFICAR SEEDS E PROTEGIDOS
    const numSeeds = estrutura.numSeeds; // 4 ou 8
    const numByes = estrutura.numByes;   // 0 (no caso de 16 atletas) ou 13 (no caso de 19)

    const atletasSeeds = jogadores.slice(0, numSeeds);
    const atletasProtegidosExtras = jogadores.slice(numSeeds, numByes); // Jogadores que ganham BYE mas não são seeds
    const atletasParaSorteio = jogadores.slice(Math.max(numSeeds, numByes));

    console.log(`🛡️ Seeds (${numSeeds}): ${atletasSeeds.map(j => j?.nome || "Desconhecido").join(", ")}`);
    if (atletasProtegidosExtras.length > 0) {
      console.log(`🛡️ Protegidos Extras (${atletasProtegidosExtras.length}): ${atletasProtegidosExtras.map(j => j?.nome || "Desconhecido").join(", ")}`);
    }
    console.log(`🎮 Para Sorteio (${atletasParaSorteio.length}): ${atletasParaSorteio.map(j => j?.nome || "Desconhecido").join(", ")}`);

    // Validar se há jogadores suficientes
    if (jogadores.length < 2) {
      throw new Error(`Erro: Insuficiente de jogadores. Encontrados: ${jogadores.length}, Mínimo: 2`);
    }

    // 3. PASSO A: TRAVAR OS SEEDS NAS POSIÇÕES OFICIAIS
    console.log(`🔒 TRAVANDO ${numSeeds} seeds nas posições oficiais...`);
    const mapaSeeds = MAPA_SEEDS[estrutura.proximaPotenciaDE2];
    
    atletasSeeds.forEach((jogador, i) => {
      const linha = mapaSeeds[i];
      chave[linha - 1] = { ...jogador, seed: i + 1, protegido: true };
      console.log(`  ✅ TRAVADO: Seed ${i + 1} (${jogador.nome} - ${jogador.elo} pts) na linha ${linha}`);
    });

    // 4. PASSO B: POSICIONAR PROTEGIDOS EXTRAS (Se houver BYEs sobrando)
    let pIdx = 0;
    if (atletasProtegidosExtras.length > 0) {
      console.log(`🛡️ Posicionando ${atletasProtegidosExtras.length} protegidos extras em linhas ímpares...`);
      
      for (let i = 0; i < chave.length; i += 2) {
        if (chave[i] === null && chave[i + 1] === null && pIdx < atletasProtegidosExtras.length) {
          chave[i] = { ...atletasProtegidosExtras[pIdx], protegido: true };
          console.log(`  ✅ Ranking ${numSeeds + pIdx + 1} (${atletasProtegidosExtras[pIdx].nome} - ${atletasProtegidosExtras[pIdx].elo} pts) na linha ${i + 1}`);
          pIdx++;
        }
      }
    }

    // 5. PASSO C: OBRIGATÓRIO - ALOCAR BYES PARA TODOS OS PROTEGIDOS
    if (numByes > 0) {
      console.log(`📍 Distribuindo ${numByes} BYEs para adversários dos protegidos...`);
      
      for (let i = 0; i < chave.length; i++) {
        if (chave[i] && chave[i].protegido) {
          const vizinho = i % 2 === 0 ? i + 1 : i - 1;
          if (chave[vizinho] === null) {
            chave[vizinho] = BYE_MARKER;
            console.log(`  → BYE na posição ${vizinho + 1} (adversário de ${chave[i].nome})`);
          }
        }
      }
    }

    // 6. PASSO D: SORTEAR O RESTANTE (O "Fogo Cruzado")
    // Se numByes for 0 (16 atletas), esse passo preencherá todas as vagas null com sorteio
    console.log(`🎲 Embaralhando ${atletasParaSorteio.length} jogadores para as vagas restantes...`);
    const sorteados = atletasParaSorteio.sort(() => Math.random() - 0.5);
    
    for (let i = 0; i < chave.length; i++) {
      if (chave[i] === null && sorteados.length > 0) {
        const jogador = sorteados.shift();
        if (jogador) {
          chave[i] = jogador;
          console.log(`  → Posição ${i + 1}: ${jogador.nome}`);
        }
      }
    }

    console.log(`🌳 Chave final (primeiras 16 posições):`);
    for (let i = 0; i < Math.min(16, chave.length); i++) {
      const item = chave[i];
      let label = "";
      if (item?.isBye) {
        label = "BYE";
      } else {
        label = item?.nome || "VAZIO";
      }
      console.log(`  [${i + 1}] ${label}`);
    }

    // 7. Gerar Partidas em Memória
    console.log(`🌳 Gerando chave com ${estrutura.fases.length} fases...`);
    const partidas: any[] = [];
    let horaAtual = new Date(`${dataInicioStr}T${horaInicioStr}`);

    for (let f = 0; f < estrutura.fases.length; f++) {
      const fase = estrutura.fases[f];
      const numCards = Math.pow(2, estrutura.fases.length - f - 1);

      console.log(`📍 Fase: ${fase}`);

      for (let i = 0; i < numCards; i++) {
        const posCard = i + 1;
        const posChaveP1 = i * 2;
        const posChaveP2 = i * 2 + 1;
        let p1 = f === 0 ? chave[posChaveP1] : null;
        let p2 = f === 0 ? chave[posChaveP2] : null;

        const temBye = p1?.id === "BYE" || p2?.id === "BYE";
        
        // CORRIGIDO: Determinar vencedor usando jogador1_id para duplas
        let vencedor = null;
        if (p1?.id === "BYE") {
          vencedor = p2?.tipo === "dupla" ? p2.jogador1_id : p2?.id;
        } else if (p2?.id === "BYE") {
          vencedor = p1?.tipo === "dupla" ? p1.jogador1_id : p1?.id;
        }

        const isoDuplasPartida = p1?.tipo === "dupla" || p2?.tipo === "dupla";
        
        const player1Id = p1?.id === "BYE" ? null : (p1 ? (isoDuplasPartida ? p1.jogador1_id : p1.id) : null);
        const player1Name = p1?.id === "BYE" ? "Bye" : (p1?.nome || "Aguardando");
        
        const player2Id = p2?.id === "BYE" ? null : (p2 ? (isoDuplasPartida ? p2.jogador1_id : p2.id) : null);
        const player2Name = p2?.id === "BYE" ? "Bye" : (p2?.nome || "Aguardando");

        partidas.push({
          torneio_id: torneioId,
          categoria,
          fase,
          posicao_chave: posCard,
          player1_id: player1Id,
          player1_name: player1Name,
          player2_id: player2Id,
          player2_name: player2Name,
          parceiro_id: isoDuplasPartida && p1?.tipo === "dupla" ? p1.jogador2_id : null,
          parceiro_name: isoDuplasPartida && p1?.tipo === "dupla" ? p1.jogador2_nome : null,
          jogador3_id: isoDuplasPartida && p2?.tipo === "dupla" ? p2.jogador2_id : null,
          jogador3_name: isoDuplasPartida && p2?.tipo === "dupla" ? p2.jogador2_nome : null,
          status: temBye ? "finalizada" : "pendente",
          vencedor_id: vencedor, // CORRIGIDO: agora é sempre um UUID válido
          data_hora: horaAtual.toISOString(),
          tipo_partida: "chave",
          modalidade: isoDuplas ? "duplas" : "simples",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });

        if (f === 0) {
          console.log(`  → Partida pos ${posCard}: ${p1?.nome || 'BYE'} vs ${p2?.nome || 'BYE'}`);
          if (!temBye) horaAtual.setMinutes(horaAtual.getMinutes() + intervaloMinutos);
        }
      }
    }

    console.log(`📅 ${partidas.length} partidas agendadas`);

    // 8. Promoção em Memória
    console.log(`🎯 Promovendo vencedores de BYE em memória...`);
    const atualizacoesOitavas: any[] = [];
    
    partidas.filter(p => p.status === "finalizada").forEach(p => {
      const idxFase = estrutura.fases.indexOf(p.fase);
      const proxFase = estrutura.fases[idxFase + 1];
      
      if (proxFase) {
        const novaPosicao = Math.ceil(p.posicao_chave / 2);
        const destino = partidas.find(d => d.fase === proxFase && d.posicao_chave === novaPosicao);
        
        const ehImpar = p.posicao_chave % 2 !== 0;
        const campoId = ehImpar ? 'player1_id' : 'player2_id';
        const campoNome = ehImpar ? 'player1_name' : 'player2_name';
        
        if (destino) {
          destino[campoId] = p.vencedor_id;
          destino[campoNome] = (p.player1_id === p.vencedor_id) ? p.player1_name : p.player2_name;
          
          // CORRIGIDO: Copiar dados de dupla (parceiro_id, parceiro_name, jogador3_id, jogador3_name)
          if (ehImpar) {
            // Vencedor vai para player1
            if (p.player1_id === p.vencedor_id) {
              // Player 1 venceu, copiar seus dados de dupla
              destino.parceiro_id = p.parceiro_id;
              destino.parceiro_name = p.parceiro_name;
            } else {
              // Player 2 venceu, copiar seus dados de dupla
              destino.parceiro_id = p.jogador3_id;
              destino.parceiro_name = p.jogador3_name;
            }
          } else {
            // Vencedor vai para player2
            if (p.player1_id === p.vencedor_id) {
              // Player 1 venceu, copiar seus dados de dupla
              destino.jogador3_id = p.parceiro_id;
              destino.jogador3_name = p.parceiro_name;
            } else {
              // Player 2 venceu, copiar seus dados de dupla
              destino.jogador3_id = p.jogador3_id;
              destino.jogador3_name = p.jogador3_name;
            }
          }
          
          const nomeVencedor = (p.player1_id === p.vencedor_id) ? p.player1_name : p.player2_name;
          console.log(`✅ ${nomeVencedor} promovido para ${proxFase} card ${novaPosicao} (${campoId === 'player1_id' ? 'player1' : 'player2'})`);
          
          atualizacoesOitavas.push({
            torneio_id: destino.torneio_id,
            categoria: destino.categoria,
            fase: proxFase,
            posicao_chave: novaPosicao,
            [campoId]: p.vencedor_id,
            [campoNome]: nomeVencedor,
            parceiro_id: destino.parceiro_id,
            parceiro_name: destino.parceiro_name,
            jogador3_id: destino.jogador3_id,
            jogador3_name: destino.jogador3_name,
            updated_at: new Date().toISOString()
          });
        }
      }
    });

    console.log(`📊 Partidas com BYE encontradas: ${partidas.filter(p => p.status === "finalizada").length}`);

    // 9. Deletar chaves antigas
    console.log(`🗑️ Deletando chaves antigas...`);
    await supabase
      .from("partidas_torneio")
      .delete()
      .eq("torneio_id", torneioId)
      .eq("categoria", categoria)
      .eq("tipo_partida", "chave");

    console.log(`✅ Chaves antigas deletadas`);

    // 10. Salvar no Banco
    console.log(`💾 Inserindo ${partidas.length} partidas no banco...`);
    const { error: insertError } = await supabase
      .from("partidas_torneio")
      .insert(partidas);

    if (insertError) {
      console.error(`❌ Erro ao inserir partidas:`, insertError);
      throw insertError;
    }

    console.log(`✅ ${partidas.length} partidas inseridas com sucesso!`);

    // 11. Atualizar as partidas das oitavas com os vencedores
    if (atualizacoesOitavas.length > 0) {
      console.log(`🔄 Atualizando ${atualizacoesOitavas.length} partidas das oitavas com os vencedores...`);
      
      for (const atualizacao of atualizacoesOitavas) {
        const { torneio_id: tid, categoria: cat, fase: f, posicao_chave: pos, ...dados } = atualizacao;
        
        const { error: updateError } = await supabase
          .from("partidas_torneio")
          .update(dados)
          .eq("torneio_id", tid)
          .eq("categoria", cat)
          .eq("fase", f)
          .eq("posicao_chave", pos);
        
        if (updateError) {
          console.error(`❌ Erro ao atualizar partida:`, updateError);
          throw updateError;
        }
      }
      
      console.log(`✅ Oitavas atualizadas com sucesso!`);
    }

    // 10. Salvar configuração em torneio_chaves_config
    console.log(`💾 Salvando configuração em torneio_chaves_config...`);
    
    // Obter o usuário logado
    const { data: { user } } = await supabase.auth.getUser();
    const userId = user?.id;
    
    // Preparar dados para inserção
    const configData = {
      torneio_id: torneioId,
      categoria: categoria,
      data_inicio: dataInicioStr,
      hora_inicio: horaInicioStr,
      hora_termino: horaFimStr,
      intervalo_minutos: intervaloMinutos,
      metodo: metodo,
      chaves_geradas: true,
      gerado_em: new Date().toISOString(),
      gerado_por: userId || null
    };
    
    // Tentar fazer upsert (inserir ou atualizar se já existe)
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
      mensagem: `${partidas.length} partidas geradas com sucesso!`
    };

  } catch (erro: any) {
    console.error(`❌ Erro ao gerar chaves para ${categoria}:`, erro);
    throw erro;
  }
}
