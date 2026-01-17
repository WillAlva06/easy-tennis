-- ============================================
-- EASY TENNIS - SETUP COMPLETO DO BANCO
-- ============================================
-- Execute este arquivo no Supabase SQL Editor
-- para criar todas as tabelas e configurações
-- ============================================

-- ============================================
-- PARTE 1: ADICIONAR COLUNAS EM PROFILES
-- ============================================

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS total_partidas INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS sequencia_vitorias INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS melhor_sequencia INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS tipo_empresa TEXT,
ADD COLUMN IF NOT EXISTS cidade TEXT,
ADD COLUMN IF NOT EXISTS estado TEXT,
ADD COLUMN IF NOT EXISTS endereco TEXT,
ADD COLUMN IF NOT EXISTS numero TEXT,
ADD COLUMN IF NOT EXISTS complemento TEXT,
ADD COLUMN IF NOT EXISTS instagram TEXT,
ADD COLUMN IF NOT EXISTS site TEXT,
ADD COLUMN IF NOT EXISTS site_url TEXT,
ADD COLUMN IF NOT EXISTS instagram_url TEXT,
ADD COLUMN IF NOT EXISTS foto_url TEXT,
ADD COLUMN IF NOT EXISTS descricao TEXT,
ADD COLUMN IF NOT EXISTS horario_funcionamento TEXT,
ADD COLUMN IF NOT EXISTS quadras_saibro INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS quadras_rapida INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS quadras_grama INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS quadras_cobertas INT DEFAULT 0;


-- ============================================
-- PARTE 2: CRIAR TODAS AS TABELAS
-- ============================================

-- TABELA ACADEMIAS
CREATE TABLE IF NOT EXISTS public.academias (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  descricao TEXT,
  endereco TEXT,
  cidade TEXT,
  estado TEXT,
  latitude NUMERIC,
  longitude NUMERIC,
  telefone TEXT,
  whatsapp TEXT,
  imagem_url TEXT,
  horario_funcionamento TEXT,
  quadras_saibro INT DEFAULT 0,
  quadras_rapida INT DEFAULT 0,
  quadras_grama INT DEFAULT 0,
  quadras_cobertas INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABELA QUADRAS
CREATE TABLE IF NOT EXISTS public.quadras (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academia_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL,
  coberta BOOLEAN DEFAULT false,
  iluminacao BOOLEAN DEFAULT false,
  preco_hora NUMERIC,
  ativa BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABELA PLANOS
CREATE TABLE IF NOT EXISTS public.planos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academia_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL,
  valor NUMERIC NOT NULL,
  aulas_por_semana INT,
  duracao_meses INT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABELA RESERVAS
CREATE TABLE IF NOT EXISTS public.reservas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quadra_id UUID NOT NULL REFERENCES public.quadras(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  data_hora TIMESTAMPTZ NOT NULL,
  duracao_horas INT NOT NULL DEFAULT 1,
  status TEXT DEFAULT 'pendente',
  qr_code TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABELA PROMOCOES
CREATE TABLE IF NOT EXISTS public.promocoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loja_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  descricao TEXT,
  foto_url TEXT,
  desconto_percentual NUMERIC,
  desconto_valor NUMERIC,
  validade TIMESTAMPTZ,
  ativa BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABELA VISITAS_LOJA
CREATE TABLE IF NOT EXISTS public.visitas_loja (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loja_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABELA AULAS
CREATE TABLE IF NOT EXISTS public.aulas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  professor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  aluno_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  data_hora TIMESTAMPTZ NOT NULL,
  qr_code TEXT UNIQUE,
  status TEXT DEFAULT 'agendada',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABELA USER_CONQUISTAS
CREATE TABLE IF NOT EXISTS public.user_conquistas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  conquista_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT user_conquista_unique UNIQUE (user_id, conquista_id)
);

-- TABELA ALERTAS_ENVIADOS
CREATE TABLE IF NOT EXISTS public.alertas_enviados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loja_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mes INT NOT NULL,
  ano INT NOT NULL,
  total_enviados INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT alertas_mes_ano_unique UNIQUE (loja_id, mes, ano)
);


-- ============================================
-- PARTE 3: CRIAR ÍNDICES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_academias_cidade ON public.academias(cidade);
CREATE INDEX IF NOT EXISTS idx_academias_estado ON public.academias(estado);
CREATE INDEX IF NOT EXISTS idx_quadras_academia ON public.quadras(academia_id);
CREATE INDEX IF NOT EXISTS idx_planos_academia ON public.planos(academia_id);
CREATE INDEX IF NOT EXISTS idx_reservas_quadra ON public.reservas(quadra_id);
CREATE INDEX IF NOT EXISTS idx_reservas_user ON public.reservas(user_id);
CREATE INDEX IF NOT EXISTS idx_reservas_data ON public.reservas(data_hora);
CREATE INDEX IF NOT EXISTS idx_promocoes_loja ON public.promocoes(loja_id);
CREATE INDEX IF NOT EXISTS idx_visitas_loja ON public.visitas_loja(loja_id);
CREATE INDEX IF NOT EXISTS idx_visitas_user ON public.visitas_loja(user_id);
CREATE INDEX IF NOT EXISTS idx_aulas_professor ON public.aulas(professor_id);
CREATE INDEX IF NOT EXISTS idx_aulas_aluno ON public.aulas(aluno_id);
CREATE INDEX IF NOT EXISTS idx_user_conquistas_user_id ON public.user_conquistas(user_id);
CREATE INDEX IF NOT EXISTS idx_alertas_loja ON public.alertas_enviados(loja_id);


-- ============================================
-- PARTE 4: HABILITAR RLS
-- ============================================

ALTER TABLE public.academias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quadras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promocoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitas_loja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aulas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_conquistas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alertas_enviados ENABLE ROW LEVEL SECURITY;


-- ============================================
-- PARTE 5: REMOVER POLICIES ANTIGAS
-- ============================================

DROP POLICY IF EXISTS "select_academias" ON public.academias;
DROP POLICY IF EXISTS "manage_academias" ON public.academias;
DROP POLICY IF EXISTS "select_quadras" ON public.quadras;
DROP POLICY IF EXISTS "manage_quadras" ON public.quadras;
DROP POLICY IF EXISTS "select_planos" ON public.planos;
DROP POLICY IF EXISTS "manage_planos" ON public.planos;
DROP POLICY IF EXISTS "select_reservas" ON public.reservas;
DROP POLICY IF EXISTS "insert_reservas" ON public.reservas;
DROP POLICY IF EXISTS "update_reservas" ON public.reservas;
DROP POLICY IF EXISTS "select_reservas_academia" ON public.reservas;
DROP POLICY IF EXISTS "update_reservas_academia" ON public.reservas;
DROP POLICY IF EXISTS "select_promocoes" ON public.promocoes;
DROP POLICY IF EXISTS "manage_promocoes" ON public.promocoes;
DROP POLICY IF EXISTS "select_visitas" ON public.visitas_loja;
DROP POLICY IF EXISTS "insert_visitas" ON public.visitas_loja;
DROP POLICY IF EXISTS "select_aulas" ON public.aulas;
DROP POLICY IF EXISTS "manage_aulas" ON public.aulas;
DROP POLICY IF EXISTS "select_user_conquistas" ON public.user_conquistas;
DROP POLICY IF EXISTS "select_alertas" ON public.alertas_enviados;
DROP POLICY IF EXISTS "manage_alertas" ON public.alertas_enviados;


-- ============================================
-- PARTE 6: CRIAR POLICIES
-- ============================================

-- ACADEMIAS
CREATE POLICY "select_academias" ON public.academias
FOR SELECT USING (true);

CREATE POLICY "manage_academias" ON public.academias
FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- QUADRAS
CREATE POLICY "select_quadras" ON public.quadras
FOR SELECT USING (true);

CREATE POLICY "manage_quadras" ON public.quadras
FOR ALL USING (auth.uid() = academia_id) WITH CHECK (auth.uid() = academia_id);

-- PLANOS
CREATE POLICY "select_planos" ON public.planos
FOR SELECT USING (true);

CREATE POLICY "manage_planos" ON public.planos
FOR ALL USING (auth.uid() = academia_id) WITH CHECK (auth.uid() = academia_id);

-- RESERVAS
-- Usuários podem ver e gerenciar suas próprias reservas
CREATE POLICY "select_reservas" ON public.reservas
FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "insert_reservas" ON public.reservas
FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "update_reservas" ON public.reservas
FOR UPDATE USING (auth.uid() = user_id);

-- Academias podem ver reservas de suas quadras
CREATE POLICY "select_reservas_academia" ON public.reservas
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.quadras q 
    WHERE q.id = reservas.quadra_id 
    AND q.academia_id = auth.uid()
  )
);

-- Academias podem atualizar reservas de suas quadras
CREATE POLICY "update_reservas_academia" ON public.reservas
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.quadras q 
    WHERE q.id = reservas.quadra_id 
    AND q.academia_id = auth.uid()
  )
);

-- PROMOCOES
CREATE POLICY "select_promocoes" ON public.promocoes
FOR SELECT USING (ativa = true OR auth.uid() = loja_id);

CREATE POLICY "manage_promocoes" ON public.promocoes
FOR ALL USING (auth.uid() = loja_id) WITH CHECK (auth.uid() = loja_id);

-- VISITAS_LOJA
CREATE POLICY "select_visitas" ON public.visitas_loja
FOR SELECT USING (auth.uid() = loja_id OR auth.uid() = user_id);

CREATE POLICY "insert_visitas" ON public.visitas_loja
FOR INSERT WITH CHECK (auth.uid() = loja_id);

-- AULAS
CREATE POLICY "select_aulas" ON public.aulas
FOR SELECT USING (auth.uid() = professor_id OR auth.uid() = aluno_id);

CREATE POLICY "manage_aulas" ON public.aulas
FOR ALL USING (auth.uid() = professor_id) WITH CHECK (auth.uid() = professor_id);

-- USER_CONQUISTAS
CREATE POLICY "select_user_conquistas" ON public.user_conquistas
FOR SELECT USING (auth.uid() = user_id);

-- ALERTAS_ENVIADOS
CREATE POLICY "select_alertas" ON public.alertas_enviados
FOR SELECT USING (auth.uid() = loja_id);

CREATE POLICY "manage_alertas" ON public.alertas_enviados
FOR ALL USING (auth.uid() = loja_id) WITH CHECK (auth.uid() = loja_id);


-- ============================================
-- ✅ SETUP COMPLETO!
-- ============================================
