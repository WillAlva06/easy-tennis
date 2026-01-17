-- ============================================
-- MÓDULO: XP E CONQUISTAS
-- ============================================

-- Tabela para armazenar as conquistas de cada usuário
CREATE TABLE IF NOT EXISTS public.user_conquistas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  conquista_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT user_conquista_unique UNIQUE (user_id, conquista_id)
);

-- Adicionar colunas na tabela profiles para o sistema de XP e conquistas
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS total_partidas INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS sequencia_vitorias INT DEFAULT 0;

-- Índices para otimizar buscas
CREATE INDEX IF NOT EXISTS idx_user_conquistas_user_id ON public.user_conquistas(user_id);

-- Habilitar RLS
ALTER TABLE public.user_conquistas ENABLE ROW LEVEL SECURITY;

-- Policies de acesso
-- Usuários podem ver suas próprias conquistas
CREATE POLICY "select_user_conquistas" ON public.user_conquistas
FOR SELECT USING (auth.uid() = user_id);

-- Ninguém pode inserir, atualizar ou deletar conquistas diretamente (apenas via funções)
CREATE POLICY "manage_user_conquistas" ON public.user_conquistas
FOR ALL USING (false) WITH CHECK (false);


-- ============================================
-- FUNÇÃO PARA ATUALIZAR ESTATÍSTICAS PÓS-PARTIDA
-- ============================================

CREATE OR REPLACE FUNCTION public.atualizar_estatisticas_partida(p_match_id UUID)
RETURNS VOID AS $$
DECLARE
  v_vencedor_id UUID;
  v_perdedor_id UUID;
  v_vencedor_sequencia INT;
BEGIN
  -- Obter IDs do vencedor e perdedor
  SELECT winner_id, (CASE WHEN player1_id = winner_id THEN player2_id ELSE player1_id END)
  INTO v_vencedor_id, v_perdedor_id
  FROM public.matches
  WHERE id = p_match_id;

  -- Atualizar estatísticas do VENCEDOR
  UPDATE public.profiles
  SET 
    total_partidas = total_partidas + 1,
    vitorias = vitorias + 1,
    sequencia_vitorias = sequencia_vitorias + 1
  WHERE id = v_vencedor_id;

  -- Atualizar estatísticas do PERDEDOR
  UPDATE public.profiles
  SET 
    total_partidas = total_partidas + 1,
    derrotas = derrotas + 1,
    sequencia_vitorias = 0 -- Zera a sequência de vitórias
  WHERE id = v_perdedor_id;

  -- Adicionar XP
  PERFORM add_xp_function(v_vencedor_id, 15); -- 15 XP para vitória
  PERFORM add_xp_function(v_perdedor_id, 5);  -- 5 XP para derrota

  -- Verificar conquistas para ambos
  PERFORM verificar_conquistas_function(v_vencedor_id);
  PERFORM verificar_conquistas_function(v_perdedor_id);

END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================
-- TRIGGER: ATUALIZAR ESTATÍSTICAS AO CONFIRMAR PARTIDA
-- ============================================

-- Trigger que chama a função quando uma partida é confirmada
CREATE OR REPLACE TRIGGER on_match_confirmed
AFTER UPDATE OF status ON public.matches
FOR EACH ROW
WHEN (OLD.status = 'pending' AND NEW.status = 'confirmed')
EXECUTE FUNCTION public.atualizar_estatisticas_partida(NEW.id);

