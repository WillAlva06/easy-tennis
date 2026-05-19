/**
 * Função para converter número de telefone para formato WhatsApp com código do país
 * 
 * Exemplos:
 * - Brasil: (11) 99999-9999 → +5511999999999
 * - Rússia: (79) 17273-1011 → +79172731011
 * - EUA: (212) 555-1234 → +12125551234
 */

// Mapa de códigos de país por DDD (para Brasil)
const BRASIL_DDDS: Record<string, string> = {
  "11": "SP", "12": "SP", "13": "SP", "14": "SP", "15": "SP", "16": "SP", "17": "SP", "18": "SP", "19": "SP",
  "21": "RJ", "22": "RJ", "24": "RJ",
  "27": "ES", "28": "ES",
  "31": "MG", "32": "MG", "33": "MG", "34": "MG", "35": "MG", "37": "MG", "38": "MG",
  "41": "PR", "42": "PR", "43": "PR", "44": "PR", "45": "PR", "46": "PR",
  "47": "SC", "48": "SC", "49": "SC",
  "51": "RS", "53": "RS", "54": "RS", "55": "RS",
  "61": "DF",
  "62": "GO", "64": "GO",
  "63": "TO",
  "65": "MT", "66": "MT",
  "67": "MS",
  "68": "AC",
  "69": "RO",
  "71": "BA", "73": "BA", "74": "BA", "75": "BA", "77": "BA",
  "79": "SE",
  "82": "AL",
  "83": "PB",
  "84": "RN",
  "85": "CE", "88": "CE",
  "86": "PI",
  "87": "PE",
  "92": "AM",
  "93": "RR",
  "94": "PA",
  "95": "AP",
  "96": "MA",
  "97": "PA",
  "98": "MA",
  "99": "MA",
};

// Mapa de códigos de país por DDD (para outros países)
const PAISES_DDDS: Record<string, { pais: string; codigo: string }> = {
  "1": { pais: "EUA/Canadá", codigo: "+1" },
  "7": { pais: "Rússia/Cazaquistão", codigo: "+7" },
  "20": { pais: "Egito", codigo: "+20" },
  "30": { pais: "Grécia", codigo: "+30" },
  "31": { pais: "Holanda", codigo: "+31" },
  "32": { pais: "Bélgica", codigo: "+32" },
  "33": { pais: "França", codigo: "+33" },
  "34": { pais: "Espanha", codigo: "+34" },
  "36": { pais: "Hungria", codigo: "+36" },
  "39": { pais: "Itália", codigo: "+39" },
  "40": { pais: "Romênia", codigo: "+40" },
  "41": { pais: "Suíça", codigo: "+41" },
  "43": { pais: "Áustria", codigo: "+43" },
  "44": { pais: "Reino Unido", codigo: "+44" },
  "45": { pais: "Dinamarca", codigo: "+45" },
  "46": { pais: "Suécia", codigo: "+46" },
  "47": { pais: "Noruega", codigo: "+47" },
  "48": { pais: "Polônia", codigo: "+48" },
  "49": { pais: "Alemanha", codigo: "+49" },
  "51": { pais: "Peru", codigo: "+51" },
  "52": { pais: "México", codigo: "+52" },
  "54": { pais: "Argentina", codigo: "+54" },
  "55": { pais: "Brasil", codigo: "+55" },
  "56": { pais: "Chile", codigo: "+56" },
  "57": { pais: "Colômbia", codigo: "+57" },
  "58": { pais: "Venezuela", codigo: "+58" },
  "60": { pais: "Malásia", codigo: "+60" },
  "61": { pais: "Austrália", codigo: "+61" },
  "62": { pais: "Indonésia", codigo: "+62" },
  "63": { pais: "Filipinas", codigo: "+63" },
  "64": { pais: "Nova Zelândia", codigo: "+64" },
  "65": { pais: "Singapura", codigo: "+65" },
  "66": { pais: "Tailândia", codigo: "+66" },
  "81": { pais: "Japão", codigo: "+81" },
  "82": { pais: "Coreia do Sul", codigo: "+82" },
  "84": { pais: "Vietnã", codigo: "+84" },
  "86": { pais: "China", codigo: "+86" },
  "90": { pais: "Turquia", codigo: "+90" },
  "91": { pais: "Índia", codigo: "+91" },
  "92": { pais: "Paquistão", codigo: "+92" },
  "93": { pais: "Afeganistão", codigo: "+93" },
  "94": { pais: "Sri Lanka", codigo: "+94" },
  "95": { pais: "Mianmar", codigo: "+95" },
  "98": { pais: "Irã", codigo: "+98" },
  "212": { pais: "Marrocos", codigo: "+212" },
  "213": { pais: "Argélia", codigo: "+213" },
  "216": { pais: "Tunísia", codigo: "+216" },
  "220": { pais: "Senegal", codigo: "+220" },
  "234": { pais: "Nigéria", codigo: "+234" },
  "254": { pais: "Quênia", codigo: "+254" },
  "256": { pais: "Uganda", codigo: "+256" },
  "263": { pais: "Zimbábue", codigo: "+263" },
  "264": { pais: "Namíbia", codigo: "+264" },
  "267": { pais: "Botsuana", codigo: "+267" },
  "298": { pais: "Ilhas Faroé", codigo: "+298" },
  "350": { pais: "Gibraltar", codigo: "+350" },
  "353": { pais: "Irlanda", codigo: "+353" },
  "354": { pais: "Islândia", codigo: "+354" },
  "355": { pais: "Albânia", codigo: "+355" },
  "356": { pais: "Malta", codigo: "+356" },
  "357": { pais: "Chipre", codigo: "+357" },
  "358": { pais: "Finlândia", codigo: "+358" },
  "359": { pais: "Bulgária", codigo: "+359" },
  "370": { pais: "Lituânia", codigo: "+370" },
  "371": { pais: "Letônia", codigo: "+371" },
  "372": { pais: "Estônia", codigo: "+372" },
  "373": { pais: "Moldávia", codigo: "+373" },
  "374": { pais: "Armênia", codigo: "+374" },
  "375": { pais: "Bielorrússia", codigo: "+375" },
  "376": { pais: "Andorra", codigo: "+376" },
  "377": { pais: "Mônaco", codigo: "+377" },
  "378": { pais: "San Marino", codigo: "+378" },
  "380": { pais: "Ucrânia", codigo: "+380" },
  "381": { pais: "Sérvia", codigo: "+381" },
  "382": { pais: "Montenegro", codigo: "+382" },
  "383": { pais: "Kosovo", codigo: "+383" },
  "385": { pais: "Croácia", codigo: "+385" },
  "386": { pais: "Eslovênia", codigo: "+386" },
  "387": { pais: "Bósnia e Herzegovina", codigo: "+387" },
  "389": { pais: "Macedônia", codigo: "+389" },
  "420": { pais: "República Tcheca", codigo: "+420" },
  "421": { pais: "Eslováquia", codigo: "+421" },
  "423": { pais: "Liechtenstein", codigo: "+423" },
  "500": { pais: "Ilhas Malvinas", codigo: "+500" },
  "501": { pais: "Belize", codigo: "+501" },
  "502": { pais: "Guatemala", codigo: "+502" },
  "503": { pais: "El Salvador", codigo: "+503" },
  "504": { pais: "Honduras", codigo: "+504" },
  "505": { pais: "Nicarágua", codigo: "+505" },
  "506": { pais: "Costa Rica", codigo: "+506" },
  "507": { pais: "Panamá", codigo: "+507" },
  "508": { pais: "Saint-Pierre e Miquelon", codigo: "+508" },
  "509": { pais: "Haiti", codigo: "+509" },
  "590": { pais: "Guadalupe", codigo: "+590" },
  "591": { pais: "Bolívia", codigo: "+591" },
  "592": { pais: "Guiana", codigo: "+592" },
  "593": { pais: "Equador", codigo: "+593" },
  "594": { pais: "Guiana Francesa", codigo: "+594" },
  "595": { pais: "Paraguai", codigo: "+595" },
  "596": { pais: "Martinica", codigo: "+596" },
  "597": { pais: "Surinã", codigo: "+597" },
  "598": { pais: "Uruguai", codigo: "+598" },
  "599": { pais: "Antilhas Holandesas", codigo: "+599" },
  "670": { pais: "Timor Leste", codigo: "+670" },
  "672": { pais: "Norfolk", codigo: "+672" },
  "673": { pais: "Brunei", codigo: "+673" },
  "674": { pais: "Nauru", codigo: "+674" },
  "675": { pais: "Papua Nova Guiné", codigo: "+675" },
  "676": { pais: "Tonga", codigo: "+676" },
  "677": { pais: "Ilhas Salomão", codigo: "+677" },
  "678": { pais: "Vanuatu", codigo: "+678" },
  "679": { pais: "Fiji", codigo: "+679" },
  "680": { pais: "Palau", codigo: "+680" },
  "681": { pais: "Wallis e Futuna", codigo: "+681" },
  "682": { pais: "Cook", codigo: "+682" },
  "683": { pais: "Niue", codigo: "+683" },
  "684": { pais: "Samoa Americana", codigo: "+684" },
  "685": { pais: "Samoa", codigo: "+685" },
  "686": { pais: "Kiribati", codigo: "+686" },
  "687": { pais: "Nova Caledônia", codigo: "+687" },
  "688": { pais: "Tuvalu", codigo: "+688" },
  "689": { pais: "Polinésia Francesa", codigo: "+689" },
  "690": { pais: "Tokelau", codigo: "+690" },
  "691": { pais: "Micronésia", codigo: "+691" },
  "692": { pais: "Ilhas Marshall", codigo: "+692" },
  "850": { pais: "Coreia do Norte", codigo: "+850" },
  "852": { pais: "Hong Kong", codigo: "+852" },
  "853": { pais: "Macau", codigo: "+853" },
  "855": { pais: "Camboja", codigo: "+855" },
  "856": { pais: "Laos", codigo: "+856" },
  "880": { pais: "Bangladesh", codigo: "+880" },
  "886": { pais: "Taiwan", codigo: "+886" },
  "960": { pais: "Maldivas", codigo: "+960" },
  "961": { pais: "Líbano", codigo: "+961" },
  "962": { pais: "Jordânia", codigo: "+962" },
  "963": { pais: "Síria", codigo: "+963" },
  "964": { pais: "Iraque", codigo: "+964" },
  "965": { pais: "Kuwait", codigo: "+965" },
  "966": { pais: "Arábia Saudita", codigo: "+966" },
  "967": { pais: "Iêmen", codigo: "+967" },
  "968": { pais: "Omã", codigo: "+968" },
  "970": { pais: "Palestina", codigo: "+970" },
  "971": { pais: "Emirados Árabes", codigo: "+971" },
  "972": { pais: "Israel", codigo: "+972" },
  "973": { pais: "Bahrein", codigo: "+973" },
  "974": { pais: "Catar", codigo: "+974" },
  "975": { pais: "Butão", codigo: "+975" },
  "976": { pais: "Mongólia", codigo: "+976" },
  "977": { pais: "Nepal", codigo: "+977" },
  "992": { pais: "Tajiquistão", codigo: "+992" },
  "993": { pais: "Turcomenistão", codigo: "+993" },
  "994": { pais: "Azerbaijão", codigo: "+994" },
  "995": { pais: "Geórgia", codigo: "+995" },
  "996": { pais: "Quirguistão", codigo: "+996" },
  "998": { pais: "Uzbequistão", codigo: "+998" }
};

/**
 * Converte um número de telefone para formato WhatsApp com código do país
 * @param telefone - Número de telefone formatado ou não
 * @param pais - País (opcional, tenta detectar automaticamente)
 * @returns Número no formato WhatsApp com código do país (ex: +5511999999999)
 */
export function converterParaWhatsApp(telefone: string, pais?: string): string {
  // Remove tudo que não é número
  const apenasNumeros = telefone.replace(/\D/g, "");

  if (!apenasNumeros) {
    return "";
  }

  // Se o número já começa com código de país (muito longo), retorna como está
  if (apenasNumeros.length > 12) {
    return "+" + apenasNumeros;
  }

  // Tenta detectar o país pelo DDD
  const ddd1 = apenasNumeros.substring(0, 1); // 1 dígito (ex: "7" para Rússia)
  const ddd2 = apenasNumeros.substring(0, 2); // 2 dígitos (ex: "79" para Rússia)
  const ddd3 = apenasNumeros.substring(0, 3); // 3 dígitos (ex: "212" para Marrocos)

  // Verifica se é outro país (1 dígito primeiro - para Rússia, EUA, etc)
  if (PAISES_DDDS[ddd1]) {
    return PAISES_DDDS[ddd1].codigo + apenasNumeros;
  }

  // Verifica se é Brasil (2 dígitos)
  if (BRASIL_DDDS[ddd2]) {
    return "+55" + apenasNumeros;
  }

  // Verifica se é outro país (3 dígitos)
  if (PAISES_DDDS[ddd3]) {
    return PAISES_DDDS[ddd3].codigo + apenasNumeros;
  }

  // Verifica se é outro país (2 dígitos)
  if (PAISES_DDDS[ddd2]) {
    return PAISES_DDDS[ddd2].codigo + apenasNumeros;
  }

  // Se não conseguir detectar, assume Brasil (padrão)
  return "+55" + apenasNumeros;
}

/**
 * Detecta o país baseado no DDD do telefone
 * @param telefone - Número de telefone
 * @returns Objeto com informações do país
 */
export function detectarPais(telefone: string): { pais: string; codigo: string } | null {
  const apenasNumeros = telefone.replace(/\D/g, "");
  const ddd1 = apenasNumeros.substring(0, 1);
  const ddd2 = apenasNumeros.substring(0, 2);
  const ddd3 = apenasNumeros.substring(0, 3);

  // Verifica outros países (1 dígito primeiro)
  if (PAISES_DDDS[ddd1]) {
    return PAISES_DDDS[ddd1];
  }

  // Verifica Brasil
  if (BRASIL_DDDS[ddd2]) {
    return { pais: "Brasil", codigo: "+55" };
  }

  // Verifica outros países (3 dígitos)
  if (PAISES_DDDS[ddd3]) {
    return PAISES_DDDS[ddd3];
  }

  // Verifica outros países (2 dígitos)
  if (PAISES_DDDS[ddd2]) {
    return PAISES_DDDS[ddd2];
  }

  return null;
}

/**
 * Formata um número de telefone para o padrão brasileiro
 * @param text - Número de telefone
 * @returns Número formatado (XX) XXXXX-XXXX ou (XX) XXXX-XXXX
 */
export function formatTelefoneBrasil(text: string): string {
  const cleaned = text.replace(/\D/g, "");

  if (cleaned.length <= 2) {
    return cleaned;
  } else if (cleaned.length <= 7) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2)}`;
  } else if (cleaned.length <= 11) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`;
  } else {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7, 11)}`;
  }
}

/**
 * Formata um número de telefone para o padrão internacional
 * @param text - Número de telefone
 * @returns Número formatado com código do país
 */
export function formatTelefoneInternacional(text: string): string {
  const whatsapp = converterParaWhatsApp(text);
  const apenasNumeros = whatsapp.replace(/\D/g, "");

  if (apenasNumeros.length <= 2) {
    return "+" + apenasNumeros;
  } else if (apenasNumeros.length <= 7) {
    return `+${apenasNumeros.slice(0, 2)} ${apenasNumeros.slice(2)}`;
  } else if (apenasNumeros.length <= 11) {
    return `+${apenasNumeros.slice(0, 2)} ${apenasNumeros.slice(2, 7)}-${apenasNumeros.slice(7)}`;
  } else {
    return `+${apenasNumeros.slice(0, 2)} ${apenasNumeros.slice(2, 7)}-${apenasNumeros.slice(7, 11)}`;
  }
}
