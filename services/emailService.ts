/**
 * 📧 SERVIÇO DE EMAIL - RESEND
 * 
 * Este serviço gerencia o envio de emails profissionais usando Resend.
 * 
 * CONFIGURAÇÃO:
 * 1. Crie uma conta em https://resend.com
 * 2. Adicione o domínio maistennis.com.br
 * 3. Configure os registros DNS
 * 4. Copie a API Key e adicione no app.json:
 *    "extra": { "RESEND_API_KEY": "re_xxx..." }
 */

import Constants from 'expo-constants';

const RESEND_API_KEY = Constants.expoConfig?.extra?.RESEND_API_KEY || 'SUA_API_KEY_AQUI';
const FROM_EMAIL = 'noreply@maistennis.com.br';
const FROM_NAME = '+Tennis';

// ✅ ADICIONADO: Constantes para URLs do Supabase
const SUPABASE_URL = 'https://qnnhdtrmzxwpbokintbv.supabase.co';
const APP_REDIRECT = 'easytennis://'; // ← Abre o app direto sem callback

/**
 * Interface para os dados de email
 */
interface EmailData {
  to: string;
  subject: string;
  html: string;
}

/**
 * Envia um email usando a API do Resend
 */
export async function sendEmail({ to, subject, html }: EmailData): Promise<boolean> {
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${FROM_NAME} <${FROM_EMAIL}>`,
        to: [to],
        subject: subject,
        html: html,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('❌ Erro ao enviar email:', error);
      return false;
    }

    const data = await response.json();
    console.log('✅ Email enviado com sucesso:', data.id);
    return true;
  } catch (error) {
    console.error('❌ Erro ao enviar email:', error);
    return false;
  }
}

/**
 * 📧 1. EMAIL DE BOAS-VINDAS + CONFIRMAÇÃO
 * Enviado quando um novo usuário se cadastra
 */
export async function sendWelcomeEmail(
  userEmail: string,
  userName: string,
  confirmationToken?: string
): Promise<boolean> {
  // ✅ CORRIGIDO: Usar URL do Supabase com redirect para o app
  const confirmationUrl = confirmationToken 
    ? `${SUPABASE_URL}/auth/v1/verify?token=${confirmationToken}&type=signup&redirect_to=${encodeURIComponent(APP_REDIRECT)}`
    : null;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Bem-vindo ao +Tennis</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
              
              <!-- Header com gradiente roxo -->
              <tr>
                <td style="background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); padding: 40px 30px; text-align: center;">
                  <img src="https://files.manuscdn.com/user_upload_by_module/session_file/310519663034964253/JPenbLIrXayavxbE.svg" alt="+Tennis" style="max-width: 200px; height: auto;" />
                </td>
              </tr>
              
              <!-- Conteúdo -->
              <tr>
                <td style="padding: 40px 30px;">
                  <h2 style="margin: 0 0 20px 0; color: #1a1a1a; font-size: 20px; font-weight: 600;">
                    Bem-vindo, ${userName}! 👋
                  </h2>
                  
                  <p style="margin: 0 0 20px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    Estamos muito felizes em ter você no <strong>+Tennis</strong>!
                  </p>
                  
                  ${confirmationUrl ? `
                  <div style="background-color: #fff7ed; border-left: 4px solid #f59e0b; padding: 16px; margin: 0 0 30px 0; border-radius: 8px;">
                    <p style="margin: 0 0 10px 0; color: #92400e; font-size: 14px; line-height: 1.6;">
                      ⚠️ <strong>Confirme seu email para ativar sua conta!</strong>
                    </p>
                    <p style="margin: 0; color: #92400e; font-size: 14px; line-height: 1.6;">
                      Clique no botão abaixo para confirmar.
                    </p>
                  </div>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="${confirmationUrl}" style="display: inline-block; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
                      Confirmar Email
                    </a>
                  </div>
                  ` : ''}
                  
                  <p style="margin: 0 0 20px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    Agora você pode:
                  </p>
                  
                  <ul style="margin: 0 0 30px 0; padding-left: 20px; color: #4a4a4a; font-size: 16px; line-height: 1.8;">
                    <li>🎾 Encontrar parceiros de tênis</li>
                    <li>🏟️ Reservar quadras</li>
                    <li>🏆 Participar de torneios</li>
                    <li>📊 Acompanhar seu desempenho</li>
                  </ul>
                  

                  
                  <p style="margin: 30px 0 0 0; color: #6a6a6a; font-size: 14px; line-height: 1.6;">
                    Dúvidas? Responda este email que vamos te ajudar! 😊
                  </p>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="background-color: #f9f9f9; padding: 30px; text-align: center; border-top: 1px solid #e5e5e5;">
                  <p style="margin: 0 0 10px 0; color: #8a8a8a; font-size: 14px;">
                    © 2026 +Tennis. Todos os direitos reservados.
                  </p>
                  <p style="margin: 0; color: #8a8a8a; font-size: 12px;">
                    Este email foi enviado para ${userEmail}
                  </p>
                </td>
              </tr>
              
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return sendEmail({
    to: userEmail,
    subject: confirmationUrl ? '🎾 Confirme seu email no +Tennis!' : '🎾 Bem-vindo ao +Tennis!',
    html,
  });
}

/**
 * 📧 2. EMAIL DE RECUPERAÇÃO DE SENHA
 * Enviado quando o usuário solicita redefinição de senha
 */
export async function sendPasswordResetEmail(
  userEmail: string,
  userName: string,
  resetToken: string
): Promise<boolean> {
  // ✅ CORRIGIDO: Usar URL do Supabase com redirect para o app
  const resetUrl = `${SUPABASE_URL}/auth/v1/verify?token=${resetToken}&type=recovery&redirect_to=${encodeURIComponent(APP_REDIRECT)}`;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Redefinir Senha</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
              
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); padding: 40px 30px; text-align: center;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: bold;">🔐 Redefinir Senha</h1>
                </td>
              </tr>
              
              <!-- Conteúdo -->
              <tr>
                <td style="padding: 40px 30px;">
                  <h2 style="margin: 0 0 20px 0; color: #1a1a1a; font-size: 22px; font-weight: 600;">
                    Olá, ${userName}! 👋
                  </h2>
                  
                  <p style="margin: 0 0 20px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    Recebemos uma solicitação para redefinir sua senha no <strong>+Tennis</strong>.
                  </p>
                  
                  <p style="margin: 0 0 30px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    Clique no botão abaixo para criar uma nova senha:
                  </p>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="${resetUrl}" style="display: inline-block; background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
                      Redefinir Senha
                    </a>
                  </div>
                  
                  <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 16px; margin: 30px 0 0 0; border-radius: 8px;">
                    <p style="margin: 0 0 10px 0; color: #991b1b; font-size: 14px; line-height: 1.6;">
                      ⚠️ <strong>Não solicitou esta alteração?</strong>
                    </p>
                    <p style="margin: 0; color: #991b1b; font-size: 14px; line-height: 1.6;">
                      Ignore este email. Sua senha permanecerá a mesma.
                    </p>
                  </div>
                  
                  <p style="margin: 30px 0 0 0; color: #8a8a8a; font-size: 12px; line-height: 1.6;">
                    Este link expira em 1 hora por segurança.
                  </p>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="background-color: #f9f9f9; padding: 30px; text-align: center; border-top: 1px solid #e5e5e5;">
                  <p style="margin: 0 0 10px 0; color: #8a8a8a; font-size: 14px;">
                    © 2026 +Tennis. Todos os direitos reservados.
                  </p>
                  <p style="margin: 0; color: #8a8a8a; font-size: 12px;">
                    Este email foi enviado para ${userEmail}
                  </p>
                </td>
              </tr>
              
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return sendEmail({
    to: userEmail,
    subject: '🔐 Redefinir senha no +Tennis',
    html,
  });
}

// ✅ NOTA: As outras funções (sendMatchInviteEmail, sendMatchResultEmail, etc.) 
// permanecem iguais, pois usam deep links internos do app (maistennis://)
// que não precisam de correção.

/**
 * 📧 3. EMAIL DE CONVITE PARA PARTIDA
 * Enviado quando um jogador convida outro para uma partida
 */
export async function sendMatchInviteEmail(
  userEmail: string,
  userName: string,
  inviterName: string,
  matchDetails: {
    date: string;
    time: string;
    location: string;
  }
): Promise<boolean> {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Convite para Partida</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
              
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); padding: 40px 30px; text-align: center;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: bold;">🎾 Convite para Partida!</h1>
                </td>
              </tr>
              
              <!-- Conteúdo -->
              <tr>
                <td style="padding: 40px 30px;">
                  <h2 style="margin: 0 0 20px 0; color: #1a1a1a; font-size: 22px; font-weight: 600;">
                    Olá, ${userName}! 👋
                  </h2>
                  
                  <p style="margin: 0 0 20px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    <strong>${inviterName}</strong> te convidou para uma partida de tênis!
                  </p>
                  
                  <!-- Card com detalhes -->
                  <div style="background-color: #f9f9f9; border-left: 4px solid #6D4AFF; padding: 20px; margin: 0 0 30px 0; border-radius: 8px;">
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      📅 <strong>Data:</strong> ${matchDetails.date}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      ⏰ <strong>Horário:</strong> ${matchDetails.time}
                    </p>
                    <p style="margin: 0; color: #1a1a1a; font-size: 16px;">
                      📍 <strong>Local:</strong> ${matchDetails.location}
                    </p>
                  </div>
                  
                  <p style="margin: 0 0 30px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    Aceite o convite no app e confirme sua presença!
                  </p>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="maistennis://convites" style="display: inline-block; background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
                      Ver Convite
                    </a>
                  </div>
                  
                  <p style="margin: 30px 0 0 0; color: #6a6a6a; font-size: 14px; line-height: 1.6; text-align: center;">
                    Nos vemos em quadra! 🎾
                  </p>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="background-color: #f9f9f9; padding: 30px; text-align: center; border-top: 1px solid #e5e5e5;">
                  <p style="margin: 0 0 10px 0; color: #8a8a8a; font-size: 14px;">
                    © 2026 +Tennis. Todos os direitos reservados.
                  </p>
                  <p style="margin: 0; color: #8a8a8a; font-size: 12px;">
                    Este email foi enviado para ${userEmail}
                  </p>
                </td>
              </tr>
              
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return sendEmail({
    to: userEmail,
    subject: `🎾 ${inviterName} te convidou para uma partida!`,
    html,
  });
}

/**
 * 📧 4. EMAIL DE RESULTADO DE PARTIDA
 * Enviado quando uma partida é finalizada
 */
export async function sendMatchResultEmail(
  userEmail: string,
  userName: string,
  matchResult: {
    opponent: string;
    score: string;
    result: 'vitoria' | 'derrota';
    eloChange: number;
    newElo: number;
  }
): Promise<boolean> {
  const resultColor = matchResult.result === 'vitoria' ? '#27C46E' : '#EF4444';
  const resultText = matchResult.result === 'vitoria' ? 'Vitória!' : 'Derrota';
  const resultEmoji = matchResult.result === 'vitoria' ? '🏆' : '💪';
  const eloChangeText = matchResult.eloChange >= 0 ? `+${matchResult.eloChange}` : `${matchResult.eloChange}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Resultado da Partida</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
              
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, ${resultColor} 0%, ${resultColor}dd 100%); padding: 40px 30px; text-align: center;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: bold;">${resultEmoji} ${resultText}</h1>
                </td>
              </tr>
              
              <!-- Conteúdo -->
              <tr>
                <td style="padding: 40px 30px;">
                  <h2 style="margin: 0 0 20px 0; color: #1a1a1a; font-size: 22px; font-weight: 600;">
                    Olá, ${userName}! 👋
                  </h2>
                  
                  <p style="margin: 0 0 30px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    Sua partida contra <strong>${matchResult.opponent}</strong> foi registrada!
                  </p>
                  
                  <!-- Card com resultado -->
                  <div style="background-color: #f9f9f9; border-left: 4px solid ${resultColor}; padding: 20px; margin: 0 0 30px 0; border-radius: 8px;">
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 18px; font-weight: 600;">
                      📊 Placar: ${matchResult.score}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      📈 ELO: ${eloChangeText} pontos
                    </p>
                    <p style="margin: 0; color: #1a1a1a; font-size: 16px;">
                      🎯 Novo ELO: <strong>${matchResult.newElo}</strong>
                    </p>
                  </div>
                  
                  <p style="margin: 0 0 30px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    ${matchResult.result === 'vitoria' 
                      ? 'Parabéns pela vitória! Continue assim! 🚀' 
                      : 'Não desanime! Use isso como motivação para melhorar! 💪'}
                  </p>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="maistennis://ranking" style="display: inline-block; background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
                      Ver Ranking
                    </a>
                  </div>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="background-color: #f9f9f9; padding: 30px; text-align: center; border-top: 1px solid #e5e5e5;">
                  <p style="margin: 0 0 10px 0; color: #8a8a8a; font-size: 14px;">
                    © 2026 +Tennis. Todos os direitos reservados.
                  </p>
                  <p style="margin: 0; color: #8a8a8a; font-size: 12px;">
                    Este email foi enviado para ${userEmail}
                  </p>
                </td>
              </tr>
              
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return sendEmail({
    to: userEmail,
    subject: `${resultEmoji} ${resultText} - Partida registrada`,
    html,
  });
}

/**
 * 📧 5. EMAIL DE CONFIRMAÇÃO DE EVENTO
 * Enviado quando um usuário se inscreve em um evento
 */
export async function sendEventConfirmationEmail(
  userEmail: string,
  userName: string,
  eventDetails: {
    type: 'clinica' | 'aula' | 'amistoso' | 'evento';
    title: string;
    date: string;
    time: string;
    location: string;
    instructor?: string;
    opponent?: string;
  }
): Promise<boolean> {
  const eventTypeEmoji = {
    clinica: '🎓',
    aula: '👨‍🏫',
    amistoso: '🤝',
    evento: '🎉'
  };

  const eventTypeName = {
    clinica: 'Clínica',
    aula: 'Aula',
    amistoso: 'Amistoso',
    evento: 'Evento'
  };

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Confirmação de ${eventTypeName[eventDetails.type]}</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
              
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); padding: 40px 30px; text-align: center;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: bold;">${eventTypeEmoji[eventDetails.type]} ${eventTypeName[eventDetails.type]} Confirmado!</h1>
                </td>
              </tr>
              
              <!-- Conteúdo -->
              <tr>
                <td style="padding: 40px 30px;">
                  <h2 style="margin: 0 0 20px 0; color: #1a1a1a; font-size: 22px; font-weight: 600;">
                    Olá, ${userName}! 👋
                  </h2>
                  
                  <p style="margin: 0 0 30px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    ${eventDetails.type === 'amistoso' 
                      ? 'Você aceitou o convite para o amistoso!' 
                      : `Sua inscrição no(a) ${eventTypeName[eventDetails.type].toLowerCase()} foi confirmada!`}
                  </p>
                  
                  <!-- Card com detalhes -->
                  <div style="background-color: #f9f9f9; border-left: 4px solid #6D4AFF; padding: 20px; margin: 0 0 30px 0; border-radius: 8px;">
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      📝 <strong>Título:</strong> ${eventDetails.title}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      📅 <strong>Data:</strong> ${eventDetails.date}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      ⏰ <strong>Horário:</strong> ${eventDetails.time}
                    </p>
                    <p style="margin: 0 ${eventDetails.instructor || eventDetails.opponent ? '0 12px 0' : ''}; color: #1a1a1a; font-size: 16px;">
                      📍 <strong>Local:</strong> ${eventDetails.location}
                    </p>
                    ${eventDetails.instructor ? `
                    <p style="margin: 0; color: #1a1a1a; font-size: 16px;">
                      👨‍🏫 <strong>Professor:</strong> ${eventDetails.instructor}
                    </p>
                    ` : ''}
                    ${eventDetails.opponent ? `
                    <p style="margin: 0; color: #1a1a1a; font-size: 16px;">
                      🤝 <strong>Adversário:</strong> ${eventDetails.opponent}
                    </p>
                    ` : ''}
                  </div>
                  
                  <div style="background-color: #fff7ed; border-left: 4px solid #f59e0b; padding: 16px; margin: 0 0 30px 0; border-radius: 8px;">
                    <p style="margin: 0; color: #92400e; font-size: 14px; line-height: 1.6;">
                      ⚠️ <strong>Lembrete:</strong> Chegue com 10 minutos de antecedência e traga seu equipamento!
                    </p>
                  </div>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="maistennis://agenda" style="display: inline-block; background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
                      Ver Minha Agenda
                    </a>
                  </div>
                  
                  <p style="margin: 30px 0 0 0; color: #6a6a6a; font-size: 14px; line-height: 1.6; text-align: center;">
                    Nos vemos em quadra! 🎾
                  </p>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="background-color: #f9f9f9; padding: 30px; text-align: center; border-top: 1px solid #e5e5e5;">
                  <p style="margin: 0 0 10px 0; color: #8a8a8a; font-size: 14px;">
                    © 2026 +Tennis. Todos os direitos reservados.
                  </p>
                  <p style="margin: 0; color: #8a8a8a; font-size: 12px;">
                    Este email foi enviado para ${userEmail}
                  </p>
                </td>
              </tr>
              
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return sendEmail({
    to: userEmail,
    subject: `${eventTypeEmoji[eventDetails.type]} ${eventTypeName[eventDetails.type]} confirmado - ${eventDetails.title}`,
    html,
  });
}

/**
 * 📧 6. EMAIL DE CONFIRMAÇÃO DE RESERVA DE QUADRA
 * Enviado quando uma reserva de quadra é confirmada
 */
export async function sendCourtReservationEmail(
  userEmail: string,
  userName: string,
  reservationDetails: {
    courtName: string;
    date: string;
    time: string;
    duration: string;
    price: string;
    location: string;
  }
): Promise<boolean> {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Reserva Confirmada</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
              
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #27C46E 0%, #22A55E 100%); padding: 40px 30px; text-align: center;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: bold;">✅ Reserva Confirmada!</h1>
                </td>
              </tr>
              
              <!-- Conteúdo -->
              <tr>
                <td style="padding: 40px 30px;">
                  <h2 style="margin: 0 0 20px 0; color: #1a1a1a; font-size: 22px; font-weight: 600;">
                    Olá, ${userName}! 👋
                  </h2>
                  
                  <p style="margin: 0 0 30px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    Sua reserva foi confirmada com sucesso!
                  </p>
                  
                  <!-- Card com detalhes -->
                  <div style="background-color: #f0fdf4; border-left: 4px solid #27C46E; padding: 20px; margin: 0 0 30px 0; border-radius: 8px;">
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      🏟️ <strong>Quadra:</strong> ${reservationDetails.courtName}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      📍 <strong>Local:</strong> ${reservationDetails.location}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      📅 <strong>Data:</strong> ${reservationDetails.date}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      ⏰ <strong>Horário:</strong> ${reservationDetails.time}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      ⏱️ <strong>Duração:</strong> ${reservationDetails.duration}
                    </p>
                    <p style="margin: 0; color: #1a1a1a; font-size: 16px;">
                      💰 <strong>Valor:</strong> ${reservationDetails.price}
                    </p>
                  </div>
                  
                  <div style="background-color: #fff7ed; border-left: 4px solid #f59e0b; padding: 16px; margin: 0 0 30px 0; border-radius: 8px;">
                    <p style="margin: 0 0 10px 0; color: #92400e; font-size: 14px; line-height: 1.6;">
                      ⚠️ <strong>Importante:</strong>
                    </p>
                    <ul style="margin: 0; padding-left: 20px; color: #92400e; font-size: 14px; line-height: 1.6;">
                      <li>Chegue com 10 minutos de antecedência</li>
                      <li>Traga documento com foto</li>
                      <li>Cancelamentos devem ser feitos com 2 horas de antecedência</li>
                    </ul>
                  </div>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="maistennis://reservas" style="display: inline-block; background: linear-gradient(135deg, #27C46E 0%, #22A55E 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
                      Ver Minhas Reservas
                    </a>
                  </div>
                  
                  <p style="margin: 30px 0 0 0; color: #6a6a6a; font-size: 14px; line-height: 1.6; text-align: center;">
                    Nos vemos na quadra! 🎾
                  </p>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="background-color: #f9f9f9; padding: 30px; text-align: center; border-top: 1px solid #e5e5e5;">
                  <p style="margin: 0 0 10px 0; color: #8a8a8a; font-size: 14px;">
                    © 2026 +Tennis. Todos os direitos reservados.
                  </p>
                  <p style="margin: 0; color: #8a8a8a; font-size: 12px;">
                    Este email foi enviado para ${userEmail}
                  </p>
                </td>
              </tr>
              
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return sendEmail({
    to: userEmail,
    subject: '✅ Reserva confirmada - +Tennis',
    html,
  });
}


/**
 * 📧 6. EMAIL DE ASSINATURA PREMIUM
 * Enviado quando um usuário assina o plano Premium
 */
export async function sendPremiumSubscriptionEmail(
  userEmail: string,
  userName: string,
  planDetails: {
    planName: string;
    price: string;
    startDate: string;
    nextBillingDate: string;
    features: string[];
  }
): Promise<boolean> {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Bem-vindo ao Premium</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
              
              <!-- Header com gradiente roxo -->
              <tr>
                <td style="background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); padding: 40px 30px; text-align: center;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 32px; font-weight: bold;">👑 Bem-vindo ao Premium!</h1>
                </td>
              </tr>
              
              <!-- Conteúdo -->
              <tr>
                <td style="padding: 40px 30px;">
                  <h2 style="margin: 0 0 20px 0; color: #1a1a1a; font-size: 22px; font-weight: 600;">
                    Parabéns, ${userName}! 🎉
                  </h2>
                  
                  <p style="margin: 0 0 20px 0; color: #4a4a4a; font-size: 16px; line-height: 1.6;">
                    Sua assinatura <strong>${planDetails.planName}</strong> foi ativada com sucesso!
                  </p>
                  
                  <!-- Card com detalhes da assinatura -->
                  <div style="background-color: #f0ebff; border-left: 4px solid #6D4AFF; padding: 20px; margin: 0 0 30px 0; border-radius: 8px;">
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px; font-weight: 600;">
                      💳 ${planDetails.planName}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      💰 <strong>Valor:</strong> ${planDetails.price}
                    </p>
                    <p style="margin: 0 0 12px 0; color: #1a1a1a; font-size: 16px;">
                      📅 <strong>Data de início:</strong> ${planDetails.startDate}
                    </p>
                    <p style="margin: 0; color: #1a1a1a; font-size: 16px;">
                      🔄 <strong>Próxima cobrança:</strong> ${planDetails.nextBillingDate}
                    </p>
                  </div>
                  
                  <h3 style="margin: 0 0 16px 0; color: #1a1a1a; font-size: 18px; font-weight: 600;">
                    ✨ Agora você tem acesso a:
                  </h3>
                  
                  <ul style="margin: 0 0 30px 0; padding-left: 20px; color: #4a4a4a; font-size: 16px; line-height: 1.8;">
                    ${planDetails.features.map(feature => `<li>${feature}</li>`).join('')}
                  </ul>
                  
                  <div style="background-color: #fef2f2; border-left: 4px solid #f59e0b; padding: 16px; margin: 0 0 30px 0; border-radius: 8px;">
                    <p style="margin: 0; color: #92400e; font-size: 14px; line-height: 1.6;">
                      💡 <strong>Dica:</strong> Abra o app para aproveitar todos os recursos Premium!
                    </p>
                  </div>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="easytennis://" style="display: inline-block; background: linear-gradient(135deg, #6D4AFF 0%, #8B5CF6 100%); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
                      Abrir +Tennis
                    </a>
                  </div>
                  
                  <p style="margin: 30px 0 0 0; color: #6a6a6a; font-size: 14px; line-height: 1.6;">
                    Dúvidas sobre sua assinatura? Responda este email que vamos te ajudar! 😊
                  </p>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="background-color: #f9f9f9; padding: 30px; text-align: center; border-top: 1px solid #e5e5e5;">
                  <p style="margin: 0 0 10px 0; color: #8a8a8a; font-size: 14px;">
                    © 2026 +Tennis. Todos os direitos reservados.
                  </p>
                  <p style="margin: 0; color: #8a8a8a; font-size: 12px;">
                    Este email foi enviado para ${userEmail}
                  </p>
                </td>
              </tr>
              
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return sendEmail({
    to: userEmail,
    subject: '👑 Bem-vindo ao +Tennis Premium!',
    html,
  });
}
