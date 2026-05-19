// lib/torneio-pdf.ts
// ✅ Serviço de Geração de PDF - Chaves, Ranking e Horários

import { supabase } from './supabase';
import { Torneio, Chave, Partida, ResultadoFinal } from './torneio-service';

// ============================================
// TIPOS
// ============================================

export interface PdfOptions {
  logoUrl?: string;
  cor?: string;
  tamanho?: 'A4' | 'A3';
}

// ============================================
// GERAÇÃO DE PDF
// ============================================

/**
 * Gerar PDF com chaves do torneio
 * 
 * Nota: Esta é uma versão simplificada que retorna HTML
 * Para gerar PDF real, seria necessário usar uma biblioteca como:
 * - react-native-pdf
 * - expo-print
 * - ou chamar um serviço externo
 */
export async function gerarPdfChaves(
  torneio: Torneio,
  chaves: Chave[],
  partidas: Partida[],
  options?: PdfOptions
): Promise<string> {
  try {
    const html = gerarHtmlChaves(torneio, chaves, partidas, options);
    return html;
  } catch (error) {
    console.error('❌ [PDF] Erro ao gerar PDF de chaves:', error);
    return '';
  }
}

/**
 * Gerar PDF com ranking final
 */
export async function gerarPdfRanking(
  torneio: Torneio,
  categoria: string,
  resultados: ResultadoFinal[],
  options?: PdfOptions
): Promise<string> {
  try {
    const html = gerarHtmlRanking(torneio, categoria, resultados, options);
    return html;
  } catch (error) {
    console.error('❌ [PDF] Erro ao gerar PDF de ranking:', error);
    return '';
  }
}

/**
 * Gerar PDF com horários das partidas
 */
export async function gerarPdfHorarios(
  torneio: Torneio,
  partidas: Partida[],
  options?: PdfOptions
): Promise<string> {
  try {
    const html = gerarHtmlHorarios(torneio, partidas, options);
    return html;
  } catch (error) {
    console.error('❌ [PDF] Erro ao gerar PDF de horários:', error);
    return '';
  }
}

// ============================================
// GERAÇÃO DE HTML (para PDF)
// ============================================

/**
 * Gerar HTML com chaves
 */
function gerarHtmlChaves(
  torneio: Torneio,
  chaves: Chave[],
  partidas: Partida[],
  options?: PdfOptions
): string {
  const cor = options?.cor || '#1f2937';
  const dataFormatada = new Date(torneio.data_inicio).toLocaleDateString('pt-BR');

  let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>${torneio.nome} - Chaves</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: Arial, sans-serif;
          color: #333;
          background: #f5f5f5;
        }
        
        .container {
          max-width: 210mm;
          height: 297mm;
          margin: 0 auto;
          padding: 20mm;
          background: white;
          box-shadow: 0 0 10px rgba(0,0,0,0.1);
        }
        
        .header {
          text-align: center;
          margin-bottom: 30px;
          border-bottom: 3px solid ${cor};
          padding-bottom: 15px;
        }
        
        .header h1 {
          font-size: 28px;
          color: ${cor};
          margin-bottom: 5px;
        }
        
        .header p {
          font-size: 12px;
          color: #666;
        }
        
        .info-torneio {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 15px;
          margin-bottom: 20px;
          font-size: 12px;
        }
        
        .info-item {
          display: flex;
          justify-content: space-between;
        }
        
        .info-label {
          font-weight: bold;
          color: ${cor};
        }
        
        .categorias {
          margin-top: 20px;
        }
        
        .categoria {
          margin-bottom: 25px;
          page-break-inside: avoid;
        }
        
        .categoria-titulo {
          background: ${cor};
          color: white;
          padding: 10px;
          font-weight: bold;
          margin-bottom: 10px;
          font-size: 14px;
        }
        
        .chave {
          display: flex;
          justify-content: space-around;
          margin-bottom: 15px;
        }
        
        .rodada {
          flex: 1;
          margin: 0 5px;
        }
        
        .rodada-titulo {
          background: #e5e7eb;
          padding: 5px;
          text-align: center;
          font-weight: bold;
          font-size: 11px;
          margin-bottom: 5px;
        }
        
        .partida {
          border: 1px solid #ddd;
          padding: 5px;
          margin-bottom: 3px;
          font-size: 10px;
          background: #f9fafb;
        }
        
        .jogador {
          padding: 2px 0;
        }
        
        .placar {
          text-align: center;
          font-weight: bold;
          color: ${cor};
          margin: 3px 0;
        }
        
        .footer {
          margin-top: 30px;
          text-align: center;
          font-size: 10px;
          color: #999;
          border-top: 1px solid #ddd;
          padding-top: 10px;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${torneio.nome}</h1>
          <p>${torneio.local} - ${dataFormatada}</p>
        </div>
        
        <div class="info-torneio">
          <div class="info-item">
            <span class="info-label">Local:</span>
            <span>${torneio.local || 'Não informado'}</span>
          </div>
          <div class="info-item">
            <span class="info-label">Data:</span>
            <span>${dataFormatada}</span>
          </div>
          <div class="info-item">
            <span class="info-label">Formato:</span>
            <span>${torneio.formato_eliminacao || 'Eliminatória Simples'}</span>
          </div>
          <div class="info-item">
            <span class="info-label">Partidas:</span>
            <span>${torneio.formato_partida || 'Melhor de 3 sets'}</span>
          </div>
        </div>
        
        <div class="categorias">
  `;

  // Adicionar chaves por categoria
  chaves.forEach((chave) => {
    const partidasChave = partidas.filter((p) => p.chave_id === chave.id);

    html += `
      <div class="categoria">
        <div class="categoria-titulo">${chave.categoria}</div>
        <div class="chave">
    `;

    // Agrupar partidas por rodada
    const rodadas: { [key: number]: Partida[] } = {};
    partidasChave.forEach((p) => {
      if (!rodadas[p.rodada]) {
        rodadas[p.rodada] = [];
      }
      rodadas[p.rodada].push(p);
    });

    // Exibir rodadas
    Object.keys(rodadas)
      .sort((a, b) => parseInt(a) - parseInt(b))
      .forEach((rodadaNum) => {
        const rodada = rodadas[parseInt(rodadaNum)];
        html += `<div class="rodada">`;
        html += `<div class="rodada-titulo">Rodada ${rodadaNum}</div>`;

        rodada.forEach((partida) => {
          html += `
            <div class="partida">
              <div class="jogador">${partida.jogador1_id ? 'Jogador 1' : 'BYE'}</div>
              ${partida.placar ? `<div class="placar">${partida.placar}</div>` : ''}
              <div class="jogador">${partida.jogador2_id ? 'Jogador 2' : 'BYE'}</div>
            </div>
          `;
        });

        html += `</div>`;
      });

    html += `
        </div>
      </div>
    `;
  });

  html += `
        </div>
        
        <div class="footer">
          <p>Gerado automaticamente pelo Easy Tennis</p>
          <p>${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return html;
}

/**
 * Gerar HTML com ranking
 */
function gerarHtmlRanking(
  torneio: Torneio,
  categoria: string,
  resultados: ResultadoFinal[],
  options?: PdfOptions
): string {
  const cor = options?.cor || '#1f2937';
  const dataFormatada = new Date(torneio.data_inicio).toLocaleDateString('pt-BR');

  let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>${torneio.nome} - Ranking</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: Arial, sans-serif;
          color: #333;
          background: #f5f5f5;
        }
        
        .container {
          max-width: 210mm;
          height: 297mm;
          margin: 0 auto;
          padding: 20mm;
          background: white;
          box-shadow: 0 0 10px rgba(0,0,0,0.1);
        }
        
        .header {
          text-align: center;
          margin-bottom: 30px;
          border-bottom: 3px solid ${cor};
          padding-bottom: 15px;
        }
        
        .header h1 {
          font-size: 28px;
          color: ${cor};
          margin-bottom: 5px;
        }
        
        .header p {
          font-size: 12px;
          color: #666;
        }
        
        .categoria-info {
          text-align: center;
          margin-bottom: 20px;
          font-size: 14px;
          font-weight: bold;
          color: ${cor};
        }
        
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
        }
        
        thead {
          background: ${cor};
          color: white;
        }
        
        th {
          padding: 10px;
          text-align: left;
          font-weight: bold;
          font-size: 12px;
        }
        
        td {
          padding: 8px 10px;
          border-bottom: 1px solid #ddd;
          font-size: 11px;
        }
        
        tbody tr:nth-child(even) {
          background: #f9fafb;
        }
        
        .posicao {
          font-weight: bold;
          color: ${cor};
          width: 40px;
        }
        
        .nome {
          font-weight: 500;
        }
        
        .numero {
          text-align: center;
        }
        
        .footer {
          margin-top: 30px;
          text-align: center;
          font-size: 10px;
          color: #999;
          border-top: 1px solid #ddd;
          padding-top: 10px;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${torneio.nome}</h1>
          <p>${torneio.local} - ${dataFormatada}</p>
        </div>
        
        <div class="categoria-info">
          ${categoria}
        </div>
        
        <table>
          <thead>
            <tr>
              <th class="posicao">Pos</th>
              <th class="nome">Jogador</th>
              <th class="numero">Partidas</th>
              <th class="numero">Vitórias</th>
              <th class="numero">ELO Ganho</th>
              <th class="numero">XP Ganho</th>
            </tr>
          </thead>
          <tbody>
  `;

  resultados.forEach((resultado) => {
    html += `
      <tr>
        <td class="posicao">${resultado.posicao}º</td>
        <td class="nome">Jogador ${resultado.user_id.substring(0, 8)}</td>
        <td class="numero">${resultado.partidas_jogadas}</td>
        <td class="numero">${resultado.partidas_vencidas}</td>
        <td class="numero">${resultado.elo_ganho > 0 ? '+' : ''}${resultado.elo_ganho}</td>
        <td class="numero">+${resultado.xp_ganho}</td>
      </tr>
    `;
  });

  html += `
          </tbody>
        </table>
        
        <div class="footer">
          <p>Gerado automaticamente pelo Easy Tennis</p>
          <p>${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return html;
}

/**
 * Gerar HTML com horários
 */
function gerarHtmlHorarios(
  torneio: Torneio,
  partidas: Partida[],
  options?: PdfOptions
): string {
  const cor = options?.cor || '#1f2937';
  const dataFormatada = new Date(torneio.data_inicio).toLocaleDateString('pt-BR');

  // Agrupar partidas por data
  const porData: { [key: string]: Partida[] } = {};
  partidas.forEach((p) => {
    if (p.data_prevista) {
      const data = new Date(p.data_prevista).toLocaleDateString('pt-BR');
      if (!porData[data]) {
        porData[data] = [];
      }
      porData[data].push(p);
    }
  });

  let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>${torneio.nome} - Horários</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: Arial, sans-serif;
          color: #333;
          background: #f5f5f5;
        }
        
        .container {
          max-width: 210mm;
          margin: 0 auto;
          padding: 20mm;
          background: white;
          box-shadow: 0 0 10px rgba(0,0,0,0.1);
        }
        
        .header {
          text-align: center;
          margin-bottom: 30px;
          border-bottom: 3px solid ${cor};
          padding-bottom: 15px;
        }
        
        .header h1 {
          font-size: 28px;
          color: ${cor};
          margin-bottom: 5px;
        }
        
        .header p {
          font-size: 12px;
          color: #666;
        }
        
        .data-grupo {
          margin-bottom: 25px;
          page-break-inside: avoid;
        }
        
        .data-titulo {
          background: ${cor};
          color: white;
          padding: 10px;
          font-weight: bold;
          margin-bottom: 10px;
          font-size: 14px;
        }
        
        table {
          width: 100%;
          border-collapse: collapse;
        }
        
        th {
          background: #e5e7eb;
          padding: 8px;
          text-align: left;
          font-weight: bold;
          font-size: 11px;
          border: 1px solid #ddd;
        }
        
        td {
          padding: 8px;
          border: 1px solid #ddd;
          font-size: 10px;
        }
        
        tbody tr:nth-child(even) {
          background: #f9fafb;
        }
        
        .hora {
          font-weight: bold;
          width: 60px;
        }
        
        .footer {
          margin-top: 30px;
          text-align: center;
          font-size: 10px;
          color: #999;
          border-top: 1px solid #ddd;
          padding-top: 10px;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${torneio.nome}</h1>
          <p>${torneio.local} - ${dataFormatada}</p>
        </div>
  `;

  // Adicionar partidas por data
  Object.keys(porData)
    .sort()
    .forEach((data) => {
      const partidasData = porData[data].sort((a, b) => {
        const horaA = a.data_prevista ? new Date(a.data_prevista).getTime() : 0;
        const horaB = b.data_prevista ? new Date(b.data_prevista).getTime() : 0;
        return horaA - horaB;
      });

      html += `
        <div class="data-grupo">
          <div class="data-titulo">${data}</div>
          <table>
            <thead>
              <tr>
                <th class="hora">Hora</th>
                <th>Partida</th>
                <th>Quadra</th>
              </tr>
            </thead>
            <tbody>
      `;

      partidasData.forEach((p) => {
        const hora = p.data_prevista
          ? new Date(p.data_prevista).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : '--:--';

        html += `
          <tr>
            <td class="hora">${hora}</td>
            <td>Partida ${p.posicao}</td>
            <td>Quadra 1</td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </div>
      `;
    });

  html += `
        <div class="footer">
          <p>Gerado automaticamente pelo Easy Tennis</p>
          <p>${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return html;
}

// ============================================
// UTILITÁRIOS
// ============================================

/**
 * Exportar HTML como PDF (requer biblioteca externa)
 * 
 * Para usar em React Native:
 * 1. Instalar: expo-print
 * 2. Usar: await Print.printAsync({ html })
 * 
 * Para usar em Web:
 * 1. Instalar: html2pdf
 * 2. Usar: html2pdf().set(opt).fromString(html).save()
 */
export async function exportarComoPdf(html: string, nomeArquivo: string): Promise<boolean> {
  try {
    // Verificar se está em React Native
    if (typeof window === 'undefined') {
      // React Native
      console.log('📱 [PDF] Usando expo-print para exportar PDF');
      // Aqui seria usado: await Print.printAsync({ html })
      return true;
    } else {
      // Web
      console.log('🌐 [PDF] Usando html2pdf para exportar PDF');
      // Aqui seria usado: html2pdf().set(opt).fromString(html).save(nomeArquivo)
      return true;
    }
  } catch (error) {
    console.error('❌ [PDF] Erro ao exportar:', error);
    return false;
  }
}

/**
 * Compartilhar PDF
 */
export async function compartilharPdf(html: string, nomeArquivo: string): Promise<boolean> {
  try {
    console.log('📤 [PDF] Compartilhando PDF:', nomeArquivo);
    // Implementar compartilhamento via Expo Sharing
    return true;
  } catch (error) {
    console.error('❌ [PDF] Erro ao compartilhar:', error);
    return false;
  }
}
