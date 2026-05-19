// ============================================
// SUPABASE EDGE FUNCTION: fetch-tennis-news
// VERSÃO CORRIGIDA COM RSS BRASILEIROS
// ============================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// RSS Feeds de sites brasileiros de tênis
const RSS_FEEDS = [
  {
    url: "https://tenisbrasil.uol.com.br/feed/",
    fonte: "TenisBrasil",
    categoria: "Geral",
  },
  {
    url: "https://ge.globo.com/rss/tenis/",
    fonte: "GE Globo",
    categoria: "Geral",
  },
];

interface NoticiaRSS {
  titulo: string;
  resumo: string | null;
  conteudo: string;
  imagem_url: string | null;
  autor: string | null;
  fonte: string;
  url_original: string;
  categoria: string;
  data_publicacao: string;
}

// Função para extrair texto de tags HTML
function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#8211;/g, "-")
    .replace(/&#8217;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .trim();
}

// Função para extrair URL de imagem do conteúdo
function extractImageUrl(content: string): string | null {
  // Tentar extrair de <img src="">
  const imgMatch = content.match(/<img[^>]+src=["']([^"'>]+)["']/i);
  if (imgMatch && imgMatch[1]) {
    return imgMatch[1];
  }

  // Tentar extrair de <media:content url="">
  const mediaMatch = content.match(/<media:content[^>]+url=["']([^"'>]+)["']/i);
  if (mediaMatch && mediaMatch[1]) {
    return mediaMatch[1];
  }

  // Tentar extrair de <enclosure url="">
  const enclosureMatch = content.match(/<enclosure[^>]+url=["']([^"'>]+)["']/i);
  if (enclosureMatch && enclosureMatch[1]) {
    return enclosureMatch[1];
  }

  return null;
}

// Função para parsear RSS XML
async function parseRSS(xmlText: string, fonte: string, categoria: string): Promise<NoticiaRSS[]> {
  const noticias: NoticiaRSS[] = [];

  try {
    // Extrair items do RSS
    const itemMatches = xmlText.matchAll(/<item>([\s\S]*?)<\/item>/g);

    for (const match of itemMatches) {
      const itemXml = match[1];

      // Extrair campos
      const tituloMatch = itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/s);
      const linkMatch = itemXml.match(/<link>(.*?)<\/link>/);
      const descriptionMatch = itemXml.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>|<description>([\s\S]*?)<\/description>/);
      const contentMatch = itemXml.match(/<content:encoded><!\[CDATA\[([\s\S]*?)\]\]><\/content:encoded>/);
      const pubDateMatch = itemXml.match(/<pubDate>(.*?)<\/pubDate>/);
      const authorMatch = itemXml.match(/<author>(.*?)<\/author>|<dc:creator><!\[CDATA\[(.*?)\]\]><\/dc:creator>/);

      const titulo = tituloMatch ? (tituloMatch[1] || tituloMatch[2] || "").trim() : "";
      const url_original = linkMatch ? linkMatch[1].trim() : "";
      const descriptionRaw = contentMatch ? contentMatch[1] : (descriptionMatch ? (descriptionMatch[1] || descriptionMatch[2] || "") : "");
      const pubDate = pubDateMatch ? pubDateMatch[1].trim() : new Date().toISOString();
      const autor = authorMatch ? (authorMatch[1] || authorMatch[2] || "").trim() : null;

      if (!titulo || !url_original) continue;

      // Extrair imagem do conteúdo ou do item XML
      let imagem_url = extractImageUrl(itemXml);
      if (!imagem_url) {
        imagem_url = extractImageUrl(descriptionRaw);
      }

      // Limpar HTML do conteúdo
      const conteudo = stripHtml(descriptionRaw);
      const resumo = conteudo.length > 200 ? conteudo.substring(0, 200) + "..." : conteudo;

      noticias.push({
        titulo,
        resumo,
        conteudo,
        imagem_url,
        autor,
        fonte,
        url_original,
        categoria,
        data_publicacao: new Date(pubDate).toISOString(),
      });
    }
  } catch (error) {
    console.error(`Erro ao parsear RSS de ${fonte}:`, error);
  }

  return noticias;
}

// Função principal
serve(async (req) => {
  try {
    // Criar cliente Supabase com service role
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let totalNovas = 0;
    let totalErros = 0;

    // Buscar notícias de cada feed
    for (const feed of RSS_FEEDS) {
      try {
        console.log(`Buscando notícias de ${feed.fonte}...`);

        // Fazer requisição HTTP para o RSS feed
        const response = await fetch(feed.url, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept": "application/rss+xml, application/xml, text/xml, */*",
          },
        });

        if (!response.ok) {
          console.error(`Erro ao buscar ${feed.fonte}: ${response.status}`);
          totalErros++;
          continue;
        }

        const xmlText = await response.text();

        // Parsear RSS
        const noticias = await parseRSS(xmlText, feed.fonte, feed.categoria);

        console.log(`${noticias.length} notícias encontradas em ${feed.fonte}`);

        // Inserir notícias no banco (ignorar duplicatas)
        for (const noticia of noticias) {
          const { error } = await supabase
            .from("noticias")
            .upsert(noticia, {
              onConflict: "url_original",
              ignoreDuplicates: true,
            });

          if (error) {
            console.error(`Erro ao inserir notícia: ${error.message}`);
          } else {
            totalNovas++;
          }
        }
      } catch (error) {
        console.error(`Erro ao processar ${feed.fonte}:`, error);
        totalErros++;
      }
    }

    // Limpar notícias antigas (manter apenas 100 mais recentes)
    try {
      await supabase.rpc("limpar_noticias_antigas");
    } catch (error) {
      console.error("Erro ao limpar notícias antigas:", error);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `${totalNovas} notícias novas adicionadas`,
        erros: totalErros,
      }),
      {
        headers: { "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Erro geral:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        headers: { "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
