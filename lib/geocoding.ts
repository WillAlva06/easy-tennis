// lib/geocoding.ts
// Utilitário para geocoding (endereço → lat/lng)

interface GeocodingResult {
  latitude: number;
  longitude: number;
  formatted_address: string;
}

/**
 * Busca coordenadas (latitude/longitude) a partir de um endereço
 * Usa a API gratuita do OpenStreetMap Nominatim
 */
export async function geocodeAddress(
  endereco: string,
  cidade: string,
  estado: string
): Promise<GeocodingResult | null> {
  try {
    // Monta o endereço completo
    const fullAddress = `${endereco}, ${cidade}, ${estado}, Brasil`;
    const encodedAddress = encodeURIComponent(fullAddress);

    // Chama API do Nominatim (OpenStreetMap)
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodedAddress}&format=json&limit=1`,
      {
        headers: {
          'User-Agent': 'EasyTennisApp/1.0',
        },
      }
     );

    if (!response.ok) {
      console.error('Erro na API de geocoding:', response.status);
      return null;
    }

    const data = await response.json();

    if (!data || data.length === 0) {
      console.log('Nenhuma coordenada encontrada para:', fullAddress);
      return null;
    }

    const result = data[0];

    return {
      latitude: parseFloat(result.lat),
      longitude: parseFloat(result.lon),
      formatted_address: result.display_name,
    };
  } catch (error) {
    console.error('Erro ao fazer geocoding:', error);
    return null;
  }
}
