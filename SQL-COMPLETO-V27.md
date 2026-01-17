# 🗄️ SQL COMPLETO - Easy Tennis V27

Execute estes SQLs na ordem no Supabase SQL Editor.

---

## 1️⃣ ADICIONAR COLUNAS EM PROFILES

```sql
-- Adicionar colunas para professores e serviços
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS especialidades TEXT,
ADD COLUMN IF NOT EXISTS certificacao_cbt BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS preco_hora NUMERIC(10, 2),
ADD COLUMN IF NOT EXISTS categoria_servico TEXT,
ADD COLUMN IF NOT EXISTS numero_conselho TEXT,
ADD COLUMN IF NOT EXISTS endereco_atendimento TEXT,
ADD COLUMN IF NOT EXISTS horario_atendimento TEXT;
```

---

## 2️⃣ TABELA DE CONVITES DE AULA

```sql
-- Tabela para convites de aula (bilateral: jogador <-> professor)
CREATE TABLE IF NOT EXISTS convites_aula (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  criador_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  tipo_criador TEXT NOT NULL CHECK (tipo_criador IN ('jogador', 'professor')),
  data_aula DATE NOT NULL,
  horario TIME NOT NULL,
  local TEXT NOT NULL,
  preco NUMERIC(10, 2),
  nivel TEXT CHECK (nivel IN ('iniciante', 'intermediario', 'avancado')),
  objetivo TEXT,
  observacoes TEXT,
  status TEXT DEFAULT 'aberto' CHECK (status IN ('aberto', 'fechado', 'cancelado')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_convites_criador ON convites_aula(criador_id);
CREATE INDEX IF NOT EXISTS idx_convites_status ON convites_aula(status);
CREATE INDEX IF NOT EXISTS idx_convites_data ON convites_aula(data_aula);

-- Habilitar RLS
ALTER TABLE convites_aula ENABLE ROW LEVEL SECURITY;

-- Políticas
CREATE POLICY "Usuários Premium podem criar convites"
ON convites_aula FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = criador_id AND
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND plan_type = 'premium'
  )
);

CREATE POLICY "Usuários Premium podem ver convites"
ON convites_aula FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND plan_type = 'premium'
  )
);

CREATE POLICY "Criadores podem atualizar seus convites"
ON convites_aula FOR UPDATE
TO authenticated
USING (auth.uid() = criador_id);
```

---

## 3️⃣ TABELA DE RESPOSTAS A CONVITES

```sql
-- Tabela para respostas aos convites
CREATE TABLE IF NOT EXISTS convites_respostas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  convite_id UUID REFERENCES convites_aula(id) ON DELETE CASCADE NOT NULL,
  respondente_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  mensagem TEXT,
  status TEXT DEFAULT 'pendente' CHECK (status IN ('pendente', 'aceito', 'recusado')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(convite_id, respondente_id)
);

CREATE INDEX IF NOT EXISTS idx_respostas_convite ON convites_respostas(convite_id);
CREATE INDEX IF NOT EXISTS idx_respostas_respondente ON convites_respostas(respondente_id);

-- Habilitar RLS
ALTER TABLE convites_respostas ENABLE ROW LEVEL SECURITY;

-- Políticas
CREATE POLICY "Usuários Premium podem responder convites"
ON convites_respostas FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = respondente_id AND
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND plan_type = 'premium'
  )
);

CREATE POLICY "Usuários podem ver suas respostas"
ON convites_respostas FOR SELECT
TO authenticated
USING (
  auth.uid() = respondente_id OR
  auth.uid() IN (
    SELECT criador_id FROM convites_aula WHERE id = convite_id
  )
);

CREATE POLICY "Respondentes podem atualizar suas respostas"
ON convites_respostas FOR UPDATE
TO authenticated
USING (auth.uid() = respondente_id);
```

---

## 4️⃣ TABELA DE BLOQUEIOS DE HORÁRIOS (ACADEMIAS)

```sql
-- Tabela para bloqueios manuais de horários
CREATE TABLE IF NOT EXISTS bloqueios_horarios (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  quadra_id UUID REFERENCES quadras(id) ON DELETE CASCADE NOT NULL,
  data DATE NOT NULL,
  horario TIME NOT NULL,
  motivo TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(quadra_id, data, horario)
);

CREATE INDEX IF NOT EXISTS idx_bloqueios_quadra ON bloqueios_horarios(quadra_id);
CREATE INDEX IF NOT EXISTS idx_bloqueios_data ON bloqueios_horarios(data);

-- Habilitar RLS
ALTER TABLE bloqueios_horarios ENABLE ROW LEVEL SECURITY;

-- Políticas
CREATE POLICY "Academias podem gerenciar bloqueios"
ON bloqueios_horarios FOR ALL
TO authenticated
USING (
  created_by = auth.uid() OR
  EXISTS (
    SELECT 1 FROM quadras 
    WHERE id = quadra_id AND empresa_id = auth.uid()
  )
);

CREATE POLICY "Todos podem ver bloqueios"
ON bloqueios_horarios FOR SELECT
TO public
USING (true);
```

---

## 5️⃣ FUNÇÃO DE TRIAL PARA PROFESSORES E SERVIÇOS

```sql
-- Atualizar função de trial para incluir professores e serviços
CREATE OR REPLACE FUNCTION initialize_trial_empresa()
RETURNS TRIGGER AS $$
BEGIN
  -- Verificar se é empresa (academia, loja, professor ou servico)
  IF NEW.tipo_empresa IN ('academia', 'loja', 'professor', 'servico') 
     AND NEW.trial_end_date IS NULL THEN
    NEW.trial_end_date = NOW() + INTERVAL '7 days';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recriar trigger
DROP TRIGGER IF EXISTS trigger_initialize_trial_empresa ON profiles;
CREATE TRIGGER trigger_initialize_trial_empresa
BEFORE INSERT ON profiles
FOR EACH ROW
EXECUTE FUNCTION initialize_trial_empresa();
```

---

## 6️⃣ DAR TRIAL PARA EMPRESAS EXISTENTES

```sql
-- Dar 7 dias de trial para professores e serviços existentes
UPDATE profiles
SET trial_end_date = NOW() + INTERVAL '7 days'
WHERE tipo_empresa IN ('professor', 'servico') 
  AND trial_end_date IS NULL;
```

---

## 7️⃣ ATUALIZAR POLÍTICAS RLS DE RESERVAS

```sql
-- Garantir que reservas funcionem com hora_inicio
DROP POLICY IF EXISTS "Usuários podem ver suas reservas" ON reservas;
CREATE POLICY "Usuários podem ver suas reservas"
ON reservas FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id OR 
  auth.uid() = jogador_id OR 
  auth.uid() = empresa_id OR
  auth.uid() IN (
    SELECT empresa_id FROM quadras WHERE id = quadra_id
  )
);
```

---

## ✅ VERIFICAÇÃO

Após executar todos os SQLs, verifique:

```sql
-- Verificar se colunas foram criadas
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'profiles' 
  AND column_name IN ('especialidades', 'certificacao_cbt', 'preco_hora', 
                       'categoria_servico', 'numero_conselho');

-- Verificar se tabelas foram criadas
SELECT table_name 
FROM information_schema.tables 
WHERE table_name IN ('convites_aula', 'convites_respostas', 'bloqueios_horarios');

-- Verificar trial de empresas
SELECT tipo_empresa, COUNT(*), 
       COUNT(CASE WHEN trial_end_date IS NOT NULL THEN 1 END) as com_trial
FROM profiles 
WHERE tipo_empresa IN ('academia', 'loja', 'professor', 'servico')
GROUP BY tipo_empresa;
```

---

## 🎯 RESUMO

**Tabelas criadas:**
- `convites_aula` - Convites de aula bilaterais
- `convites_respostas` - Respostas aos convites
- `bloqueios_horarios` - Bloqueios manuais de quadras

**Colunas adicionadas em profiles:**
- `especialidades` - Especialidades do professor
- `certificacao_cbt` - Se tem certificação CBT
- `preco_hora` - Preço por hora (professor)
- `categoria_servico` - Categoria do serviço de saúde
- `numero_conselho` - CRM/CREFITO/CRN
- `endereco_atendimento` - Endereço do consultório
- `horario_atendimento` - Horário de funcionamento

**Funções atualizadas:**
- Trial automático para professores e serviços

---

**Tudo pronto para uso!** 🚀
