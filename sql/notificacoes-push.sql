-- ==========================================
-- SISTEMA DE NOTIFICAÇÕES PUSH - +TENNIS
-- ==========================================

-- 1. Tabela de Tokens de Push
CREATE TABLE IF NOT EXISTS push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  device_type TEXT CHECK (device_type IN ('ios', 'android', 'web')),
  device_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_push_tokens_user_id ON push_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_push_tokens_token ON push_tokens(token);

-- 2. Tabela de Preferências de Notificações
CREATE TABLE IF NOT EXISTS notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Torneios
  torneios_novos BOOLEAN DEFAULT true,
  torneios_inscricoes BOOLEAN DEFAULT true,
  torneios_resultados BOOLEAN DEFAULT true,
  torneios_lembretes BOOLEAN DEFAULT true,
  
  -- Amistosos
  amistosos_convites BOOLEAN DEFAULT true,
  amistosos_confirmacoes BOOLEAN DEFAULT true,
  amistosos_cancelamentos BOOLEAN DEFAULT true,
  amistosos_lembretes BOOLEAN DEFAULT true,
  
  -- Aulas
  aulas_convites BOOLEAN DEFAULT true,
  aulas_confirmacoes BOOLEAN DEFAULT true,
  aulas_cancelamentos BOOLEAN DEFAULT true,
  aulas_lembretes BOOLEAN DEFAULT true,
  
  -- Promoções e Eventos
  promocoes_lojas BOOLEAN DEFAULT true,
  promocoes_eventos BOOLEAN DEFAULT true,
  promocoes_descontos BOOLEAN DEFAULT false,
  
  -- Mensagens e Social
  mensagens_chat BOOLEAN DEFAULT true,
  mensagens_avisos BOOLEAN DEFAULT true,
  social_seguindo BOOLEAN DEFAULT true,
  social_curtidas BOOLEAN DEFAULT false,
  
  -- Geral
  notificacoes_ativadas BOOLEAN DEFAULT true,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índice para performance
CREATE INDEX IF NOT EXISTS idx_notification_preferences_user_id ON notification_preferences(user_id);

-- 3. Tabela de Histórico de Notificações
CREATE TABLE IF NOT EXISTS notifications_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB,
  category TEXT NOT NULL,
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  read_at TIMESTAMP WITH TIME ZONE,
  clicked_at TIMESTAMP WITH TIME ZONE
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_notifications_history_user_id ON notifications_history(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_history_sent_at ON notifications_history(sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_history_category ON notifications_history(category);

-- 4. Função para criar preferências padrão ao criar usuário
CREATE OR REPLACE FUNCTION create_default_notification_preferences()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Trigger para criar preferências automaticamente
DROP TRIGGER IF EXISTS on_auth_user_created_notification_prefs ON auth.users;
CREATE TRIGGER on_auth_user_created_notification_prefs
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_default_notification_preferences();

-- 6. Função para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 7. Triggers para atualizar updated_at
DROP TRIGGER IF EXISTS update_push_tokens_updated_at ON push_tokens;
CREATE TRIGGER update_push_tokens_updated_at
  BEFORE UPDATE ON push_tokens
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_notification_preferences_updated_at ON notification_preferences;
CREATE TRIGGER update_notification_preferences_updated_at
  BEFORE UPDATE ON notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 8. Políticas RLS (Row Level Security)

-- Push Tokens
ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários podem ver seus próprios tokens"
  ON push_tokens FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem inserir seus próprios tokens"
  ON push_tokens FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar seus próprios tokens"
  ON push_tokens FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem deletar seus próprios tokens"
  ON push_tokens FOR DELETE
  USING (auth.uid() = user_id);

-- Notification Preferences
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários podem ver suas próprias preferências"
  ON notification_preferences FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas próprias preferências"
  ON notification_preferences FOR UPDATE
  USING (auth.uid() = user_id);

-- Notifications History
ALTER TABLE notifications_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários podem ver seu próprio histórico"
  ON notifications_history FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar seu próprio histórico"
  ON notifications_history FOR UPDATE
  USING (auth.uid() = user_id);

-- ==========================================
-- FIM DO SCRIPT
-- ==========================================

-- Verificar se tudo foi criado corretamente
SELECT 'Tabelas criadas:' as status;
SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE '%push%' OR tablename LIKE '%notification%';

SELECT 'Índices criados:' as status;
SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND (indexname LIKE '%push%' OR indexname LIKE '%notification%');
