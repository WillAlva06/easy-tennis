-- ⚡ ÍNDICES PARA OTIMIZAÇÃO DE PERFORMANCE
-- Execute este arquivo no Supabase SQL Editor para melhorar a performance das queries

-- ==================== PROFILES ====================
CREATE INDEX IF NOT EXISTS idx_profiles_cidade ON profiles(cidade);
CREATE INDEX IF NOT EXISTS idx_profiles_elo ON profiles(elo);
CREATE INDEX IF NOT EXISTS idx_profiles_premium ON profiles(premium);
CREATE INDEX IF NOT EXISTS idx_profiles_estado ON profiles(estado);

-- ==================== PARTIDAS ====================
CREATE INDEX IF NOT EXISTS idx_partidas_data ON partidas(data_partida);
CREATE INDEX IF NOT EXISTS idx_partidas_jogador1 ON partidas(jogador1_id);
CREATE INDEX IF NOT EXISTS idx_partidas_jogador2 ON partidas(jogador2_id);
CREATE INDEX IF NOT EXISTS idx_partidas_status ON partidas(status);
CREATE INDEX IF NOT EXISTS idx_partidas_tipo ON partidas(tipo);

-- ==================== TORNEIOS ====================
CREATE INDEX IF NOT EXISTS idx_torneios_data_inicio ON torneios(data_inicio);
CREATE INDEX IF NOT EXISTS idx_torneios_data_fim ON torneios(data_fim);
CREATE INDEX IF NOT EXISTS idx_torneios_cidade ON torneios(cidade);
CREATE INDEX IF NOT EXISTS idx_torneios_status ON torneios(status);
CREATE INDEX IF NOT EXISTS idx_torneios_organizador ON torneios(organizador_id);

-- ==================== INSCRIÇÕES TORNEIO ====================
CREATE INDEX IF NOT EXISTS idx_inscricoes_torneio_id ON inscricoes_torneio(torneio_id);
CREATE INDEX IF NOT EXISTS idx_inscricoes_jogador_id ON inscricoes_torneio(jogador_id);
CREATE INDEX IF NOT EXISTS idx_inscricoes_status ON inscricoes_torneio(status);
CREATE INDEX IF NOT EXISTS idx_inscricoes_categoria ON inscricoes_torneio(categoria);

-- ==================== NOTIFICAÇÕES ====================
CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario ON notificacoes(usuario_id);
CREATE INDEX IF NOT EXISTS idx_notificacoes_lida ON notificacoes(lida);
CREATE INDEX IF NOT EXISTS idx_notificacoes_data ON notificacoes(data_criacao);

-- ==================== ACADEMIAS ====================
CREATE INDEX IF NOT EXISTS idx_academias_cidade ON academias(cidade);
CREATE INDEX IF NOT EXISTS idx_academias_estado ON academias(estado);
CREATE INDEX IF NOT EXISTS idx_academias_ativa ON academias(ativa);

-- ==================== AMISTOSOS ====================
CREATE INDEX IF NOT EXISTS idx_amistosos_data ON amistosos(data_amistoso);
CREATE INDEX IF NOT EXISTS idx_amistosos_criador ON amistosos(criador_id);
CREATE INDEX IF NOT EXISTS idx_amistosos_cidade ON amistosos(cidade);
CREATE INDEX IF NOT EXISTS idx_amistosos_status ON amistosos(status);

-- ==================== VERIFICAÇÃO ====================
-- Verificar índices criados
SELECT
    schemaname,
    tablename,
    indexname,
    indexdef
FROM
    pg_indexes
WHERE
    schemaname = 'public'
    AND indexname LIKE 'idx_%'
ORDER BY
    tablename,
    indexname;
