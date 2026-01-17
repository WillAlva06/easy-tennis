-- ============================================================
-- FUNÇÃO PARA DELETAR CONTA DO USUÁRIO (LGPD Art. 18)
-- ============================================================
-- Esta função permite que o usuário delete sua própria conta
-- e todos os dados relacionados de forma segura e irreversível.
-- ============================================================

CREATE OR REPLACE FUNCTION delete_user_account()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  user_id UUID;
  result jsonb;
BEGIN
  -- Pegar ID do usuário autenticado
  user_id := auth.uid();
  
  IF user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'Usuário não autenticado'
    );
  END IF;
  
  -- Log para auditoria (opcional)
  RAISE NOTICE 'Deletando conta do usuário: %', user_id;
  
  -- Deletar dados relacionados (em ordem de dependências)
  -- Notificações
  DELETE FROM notificacoes WHERE user_id = user_id;
  DELETE FROM notificacoes_promocoes WHERE user_id = user_id;
  DELETE FROM notificacoes_avaliacoes WHERE user_id = user_id;
  
  -- Histórico e estatísticas
  DELETE FROM xp_history WHERE user_id = user_id;
  DELETE FROM perfil_visualizacoes WHERE visualizador_id = user_id OR perfil_id = user_id;
  DELETE FROM analises_categoria WHERE user_id = user_id;
  
  -- Avaliações
  DELETE FROM avaliacoes WHERE user_id = user_id;
  DELETE FROM avaliacoes_lojas WHERE user_id = user_id;
  
  -- QR Codes e validações
  DELETE FROM qr_validacoes WHERE user_id = user_id;
  DELETE FROM qr_descontos WHERE user_id = user_id;
  
  -- Reservas e agendamentos
  DELETE FROM reservas WHERE user_id = user_id;
  DELETE FROM agendamentos WHERE user_id = user_id;
  
  -- Convites e aulas
  DELETE FROM convites_aula WHERE professor_id = user_id OR aluno_id = user_id;
  DELETE FROM amistoso_respostas WHERE user_id = user_id;
  
  -- Amistosos
  DELETE FROM amistosos WHERE player1_id = user_id OR player2_id = user_id;
  
  -- Rankings
  DELETE FROM ranking_participantes WHERE jogador_id = user_id;
  DELETE FROM ranking_partidas WHERE jogador1_id = user_id OR jogador2_id = user_id;
  
  -- Partidas
  DELETE FROM matches WHERE player1_id = user_id OR player2_id = user_id;
  DELETE FROM partidas WHERE player1_id = user_id OR player2_id = user_id;
  DELETE FROM partidas_torneio WHERE jogador1_id = user_id OR jogador2_id = user_id;
  
  -- Torneios
  DELETE FROM torneio_inscricoes WHERE jogador_id = user_id;
  DELETE FROM torneio_chaves_config WHERE torneio_id IN (
    SELECT id FROM torneios WHERE empresa_id = user_id
  );
  
  -- Clínicas
  DELETE FROM clinica_inscricoes WHERE user_id = user_id;
  
  -- Pacotes
  DELETE FROM pacotes_comprados WHERE user_id = user_id;
  
  -- Se for empresa, deletar dados da empresa
  DELETE FROM rankings WHERE profile_id = user_id;
  DELETE FROM torneios WHERE empresa_id = user_id;
  DELETE FROM quadras WHERE empresa_id = user_id;
  DELETE FROM clinicas WHERE professor_id = user_id;
  DELETE FROM produtos WHERE loja_id = user_id;
  DELETE FROM produtos_destaque WHERE loja_id = user_id;
  DELETE FROM professor_areas_atuacao WHERE professor_id = user_id;
  DELETE FROM empresas WHERE user_id = user_id;
  
  -- Deletar perfil público (se existir)
  DELETE FROM players_public WHERE id = user_id;
  
  -- Deletar perfil principal
  DELETE FROM profiles WHERE id = user_id;
  
  -- Deletar conta do Auth (isso fará logout automático)
  DELETE FROM auth.users WHERE id = user_id;
  
  RETURN jsonb_build_object(
    'success', true, 
    'message', 'Conta deletada com sucesso'
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', SQLERRM
    );
END;
$$;

-- Dar permissão para usuários autenticados executarem a função
GRANT EXECUTE ON FUNCTION delete_user_account() TO authenticated;

-- Comentário para documentação
COMMENT ON FUNCTION delete_user_account() IS 
'Função para deletar conta do usuário e todos os dados relacionados (LGPD Art. 18). Apenas o próprio usuário pode deletar sua conta.';
