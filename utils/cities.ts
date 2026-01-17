// utils/cities.ts

export const ESTADOS = [
  { label: "AC", value: "AC" }, { label: "AL", value: "AL" },
  { label: "AP", value: "AP" }, { label: "AM", value: "AM" },
  { label: "BA", value: "BA" }, { label: "CE", value: "CE" },
  { label: "DF", value: "DF" }, { label: "ES", value: "ES" },
  { label: "GO", value: "GO" }, { label: "MA", value: "MA" },
  { label: "MT", value: "MT" }, { label: "MS", value: "MS" },
  { label: "MG", value: "MG" }, { label: "PA", value: "PA" },
  { label: "PB", value: "PB" }, { label: "PR", value: "PR" },
  { label: "PE", value: "PE" }, { label: "PI", value: "PI" },
  { label: "RJ", value: "RJ" }, { label: "RN", value: "RN" },
  { label: "RS", value: "RS" }, { label: "RO", value: "RO" },
  { label: "RR", value: "RR" }, { label: "SC", value: "SC" },
  { label: "SP", value: "SP" }, { label: "SE", value: "SE" },
  { label: "TO", value: "TO" },
];

export const CITIES: Record<string, { label: string; value: string }[]> = {
  AC: [
    { label: "Rio Branco", value: "Rio Branco" },
  ],

  AL: [
    { label: "Maceió", value: "Maceió" },
    { label: "Arapiraca", value: "Arapiraca" },
  ],

  AP: [
    { label: "Macapá", value: "Macapá" },
  ],

  AM: [
    { label: "Manaus", value: "Manaus" },
    { label: "Parintins", value: "Parintins" },
  ],

  BA: [
    { label: "Salvador", value: "Salvador" },
    { label: "Feira de Santana", value: "Feira de Santana" },
    { label: "Vitória da Conquista", value: "Vitória da Conquista" },
    { label: "Camaçari", value: "Camaçari" },
    { label: "Itabuna", value: "Itabuna" },
    { label: "Juazeiro", value: "Juazeiro" },
  ],

  CE: [
    { label: "Fortaleza", value: "Fortaleza" },
    { label: "Caucaia", value: "Caucaia" },
    { label: "Juazeiro do Norte", value: "Juazeiro do Norte" },
    { label: "Maracanaú", value: "Maracanaú" },
    { label: "Sobral", value: "Sobral" },
  ],

  DF: [
    { label: "Brasília", value: "Brasília" },
  ],

  ES: [
    { label: "Serra", value: "Serra" },
    { label: "Vila Velha", value: "Vila Velha" },
    { label: "Vitória", value: "Vitória" },
    { label: "Cariacica", value: "Cariacica" },
  ],

  GO: [
    { label: "Goiânia", value: "Goiânia" },
    { label: "Aparecida de Goiânia", value: "Aparecida de Goiânia" },
    { label: "Anápolis", value: "Anápolis" },
  ],

  MA: [
    { label: "São Luís", value: "São Luís" },
    { label: "Imperatriz", value: "Imperatriz" },
  ],

  MT: [
    { label: "Cuiabá", value: "Cuiabá" },
    { label: "Várzea Grande", value: "Várzea Grande" },
  ],

  MS: [
    { label: "Campo Grande", value: "Campo Grande" },
    { label: "Dourados", value: "Dourados" },
  ],

  MG: [
    { label: "Belo Horizonte", value: "Belo Horizonte" },
    { label: "Uberlândia", value: "Uberlândia" },
    { label: "Contagem", value: "Contagem" },
    { label: "Juiz de Fora", value: "Juiz de Fora" },
    { label: "Betim", value: "Betim" },
    { label: "Montes Claros", value: "Montes Claros" },
    { label: "Uberaba", value: "Uberaba" },
  ],

  PA: [
    { label: "Belém", value: "Belém" },
    { label: "Ananindeua", value: "Ananindeua" },
    { label: "Santarém", value: "Santarém" },
  ],

  PB: [
    { label: "João Pessoa", value: "João Pessoa" },
    { label: "Campina Grande", value: "Campina Grande" },
  ],

  PR: [
    { label: "Curitiba", value: "Curitiba" },
    { label: "Londrina", value: "Londrina" },
    { label: "Maringá", value: "Maringá" },
    { label: "Ponta Grossa", value: "Ponta Grossa" },
    { label: "Cascavel", value: "Cascavel" },
    { label: "Foz do Iguaçu", value: "Foz do Iguaçu" },
  ],

  PE: [
    { label: "Recife", value: "Recife" },
    { label: "Jaboatão dos Guararapes", value: "Jaboatão dos Guararapes" },
    { label: "Olinda", value: "Olinda" },
    { label: "Caruaru", value: "Caruaru" },
  ],

  PI: [
    { label: "Teresina", value: "Teresina" },
    { label: "Parnaíba", value: "Parnaíba" },
  ],

  RJ: [
    { label: "Rio de Janeiro", value: "Rio de Janeiro" },
    { label: "São Gonçalo", value: "São Gonçalo" },
    { label: "Duque de Caxias", value: "Duque de Caxias" },
    { label: "Nova Iguaçu", value: "Nova Iguaçu" },
    { label: "Niterói", value: "Niterói" },
    { label: "Campos dos Goytacazes", value: "Campos dos Goytacazes" },
    { label: "Petrópolis", value: "Petrópolis" },
  ],

  RN: [
    { label: "Natal", value: "Natal" },
    { label: "Mossoró", value: "Mossoró" },
  ],

  RO: [
    { label: "Porto Velho", value: "Porto Velho" },
    { label: "Ji-Paraná", value: "Ji-Paraná" },
  ],

  RR: [
    { label: "Boa Vista", value: "Boa Vista" },
  ],

  RS: [
    { label: "Porto Alegre", value: "Porto Alegre" },
    { label: "Caxias do Sul", value: "Caxias do Sul" },
    { label: "Pelotas", value: "Pelotas" },
    { label: "Canoas", value: "Canoas" },
    { label: "Santa Maria", value: "Santa Maria" },
  ],

  SC: [
    { label: "Joinville", value: "Joinville" },
    { label: "Florianópolis", value: "Florianópolis" },
    { label: "Blumenau", value: "Blumenau" },
    { label: "Chapecó", value: "Chapecó" },
  ],

  SP: [
    { label: "São Paulo", value: "São Paulo" },
    { label: "Guarulhos", value: "Guarulhos" },
    { label: "Campinas", value: "Campinas" },
    { label: "São Bernardo do Campo", value: "São Bernardo do Campo" },
    { label: "Santo André", value: "Santo André" },
    { label: "Osasco", value: "Osasco" },
    { label: "Ribeirão Preto", value: "Ribeirão Preto" },
    { label: "Sorocaba", value: "Sorocaba" },
    { label: "São José dos Campos", value: "São José dos Campos" },
    { label: "Santos", value: "Santos" },
  ],

  SE: [
    { label: "Aracaju", value: "Aracaju" },
    { label: "Nossa Senhora do Socorro", value: "Nossa Senhora do Socorro" },
  ],

  TO: [
    { label: "Palmas", value: "Palmas" },
  ],
};

export function getCitiesByState(state: string): string[] {
  const citiesData = CITIES[state];
  if (!citiesData) return [];
  return citiesData.map(city => city.value);
}
