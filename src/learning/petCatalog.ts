export const rarities = ['Comum', 'Incomum', 'Raro', 'Épico', 'Lendário', 'Mítico', 'Divino'] as const;
export const baseMultipliers = [1, 1.5, 2, 3, 5, 8, 10] as const;
export const evolution = [
  { name: 'Filhote', level: 1, factor: 1 },
  { name: 'Jovem', level: 10, factor: 1.1 },
  { name: 'Adulto', level: 25, factor: 1.25 },
  { name: 'Mestre', level: 50, factor: 1.5 },
  { name: 'Supremo', level: 100, factor: 2 },
  { name: 'Ascendido', level: 100, factor: 3 },
] as const;

export const petRules = {
  maxMultiplier: 30, secondaryShare: 0.1, xpCoefficient: 50, xpExponent: 1.35, fractionalScale: 10_000,
  starterCount: 6, ascensionCost: 400, ascensionBond: 85, ascensionWorlds: 6, ascensionTraining: 12,
  careDailyXp: 30, careDelay: 8_000,
};
export const slotLevels = [1, 15, 30, 50, 75, 100] as const;
export const collectionTitles = ['Domésticos', 'Floresta', 'Aquáticos', 'Savana', 'Dragões elementais', 'Criaturas mágicas',
  'Criaturas cósmicas', 'Companheiros lendários', 'Companheiros divinos'] as const;

type Form = 'round' | 'long' | 'bird' | 'shell' | 'dragon' | 'hoof' | 'aqua' | 'fantasy';
type SpeciesDraft = [id: string, name: string, form: Form, rarity: number, group: number, colors: [number, number, number],
  personality: string, ability: string];
const drafts: SpeciesDraft[] = [
  ['finny', 'Capivara', 'round', 0, 1, [0xa86946, 0xedd5a4, 0x386e50], 'Tranquila', 'Caminhada ribeirinha'],
  ['cachorro', 'Cachorro', 'long', 0, 0, [0xc58039, 0xf3dfbb, 0x683a24], 'Aventureiro', 'Busca a bola'],
  ['gato', 'Gato', 'long', 0, 0, [0x667292, 0xf4dfc5, 0x283c55], 'Curioso', 'Salto silencioso'],
  ['coelho', 'Coelho', 'round', 0, 0, [0xd5bcc2, 0xf6eddf, 0xb15573], 'Atento', 'Salto de jardim'],
  ['porquinho', 'Porquinho', 'round', 0, 0, [0xe28796, 0xf6c7bd, 0x8b4641], 'Afetuoso', 'Dança do focinho'],
  ['tartaruga', 'Tartaruga', 'shell', 0, 2, [0x549966, 0xd5c487, 0x245041], 'Paciente', 'Mergulho tranquilo'],
  ['raposa', 'Raposa', 'long', 1, 1, [0xf38643, 0xffffe2, 0x663c26], 'Ágil', 'Corrida de folhas'],
  ['coruja', 'Coruja', 'bird', 1, 1, [0x8e6754, 0xf7edc8, 0xe8a44b], 'Observadora', 'Voo na penumbra'],
  ['arara', 'Arara-azul', 'bird', 2, 1, [0x277abc, 0xf5c648, 0x162b62], 'Comunicativa', 'Voo do cerrado'],
  ['tucano', 'Tucano', 'bird', 1, 1, [0x272940, 0xffffff, 0xea8e25], 'Brincalhão', 'Salto de galho'],
  ['mico', 'Mico-leão-dourado', 'long', 2, 1, [0xde8430, 0xffcf65, 0xa54b2c], 'Sociável', 'Equilíbrio na copa'],
  ['chinchila', 'Chinchila', 'round', 1, 0, [0x8890a6, 0xfaf0e2, 0x52476d], 'Gentil', 'Salto de poeira'],
  ['ovelha', 'Ovelha', 'hoof', 1, 0, [0xe2e3cf, 0xbfa3ad, 0x504b5b], 'Dócil', 'Corrida no campo'],
  ['pinguim', 'Pinguim', 'bird', 2, 2, [0x263a63, 0xfaf5ec, 0xe2ab39], 'Sociável', 'Deslize no gelo'],
  ['panda', 'Panda', 'round', 2, 1, [0xf4eddf, 0xf9f7ec, 0x252334], 'Sereno', 'Rolamento de bambu'],
  ['elefante', 'Elefante', 'hoof', 2, 3, [0x7f91a5, 0xd3b5b7, 0x455777], 'Protetor', 'Jato da tromba'],
  ['camaleao', 'Camaleão', 'long', 2, 1, [0x70a936, 0xecdd73, 0x237a73], 'Observador', 'Camuflagem colorida'],
  ['beija-flor', 'Beija-flor', 'bird', 2, 1, [0x32ad91, 0xeec467, 0x6d327a], 'Veloz', 'Voo suspenso'],
  ['urso', 'Urso', 'round', 3, 1, [0x865b46, 0xe5c492, 0x462a31], 'Afetuoso', 'Abraço da floresta'],
  ['dragao', 'Dragão de brasa', 'dragon', 3, 4, [0xaa4434, 0xfbbb52, 0x782f32], 'Ousado', 'Asas de brasa'],
  ['lontra', 'Lontra', 'aqua', 1, 2, [0x875942, 0xe8cda5, 0x6bd1d4], 'Brincalhona', 'Nado em espiral'],
  ['axolote', 'Axolote', 'aqua', 2, 2, [0xde7cad, 0xffc2ca, 0xa33d75], 'Curioso', 'Dança das brânquias'],
  ['golfinho', 'Golfinho-azul', 'aqua', 3, 2, [0x578eb6, 0xd2eef5, 0x29558d], 'Comunicativo', 'Salto de onda'],
  ['leao', 'Leão da savana', 'hoof', 3, 3, [0xb47937, 0xffd58a, 0x74331e], 'Corajoso', 'Rugido brincalhão'],
  ['zebra', 'Zebra', 'hoof', 2, 3, [0xeae9e4, 0xffffff, 0x31394b], 'Atenta', 'Trote em grupo'],
  ['dragao-onda', 'Dragão de maré', 'dragon', 4, 4, [0x338eb3, 0x91edec, 0x4c49ab], 'Paciente', 'Asas de maré'],
  ['dragao-vento', 'Dragão de vento', 'dragon', 4, 4, [0xa1c7bc, 0xf9f4e2, 0x3a8090], 'Livre', 'Espiral de vento'],
  ['grifo', 'Grifo da serra', 'fantasy', 4, 7, [0xa96b39, 0xf9d890, 0x85462f], 'Corajoso', 'Voo de montanha'],
  ['broto', 'Guardião dos brotos', 'fantasy', 3, 5, [0x74954e, 0xe9d88c, 0x3a664e], 'Cuidadoso', 'Floresce ao dançar'],
  ['unicornio', 'Unicórnio de ametista', 'fantasy', 5, 5, [0xb89fec, 0xffe0f7, 0x6946af], 'Empático', 'Rastro de ametista'],
  ['cometa', 'Raposa-cometa', 'long', 5, 6, [0x6344a8, 0x92d9e8, 0xf19cdb], 'Curiosa', 'Cauda de cometa'],
  ['fenix', 'Fênix aurora', 'bird', 5, 7, [0xe66f46, 0xffde6b, 0xd7478b], 'Otimista', 'Voo da aurora'],
  ['orca-celeste', 'Orca celeste', 'aqua', 6, 6, [0x333565, 0xb9eff4, 0x7fe4c5], 'Serena', 'Maré de estrelas'],
  ['dragao-sol', 'Dragão solar', 'dragon', 6, 8, [0xeaaa42, 0xfff5bc, 0xde528e], 'Protetor', 'Círculo solar'],
  ['kirin', 'Kirin de cristal', 'fantasy', 6, 8, [0x68bcb4, 0xf3ffe9, 0x7667d5], 'Diplomático', 'Passo prismático'],
];
const petPrices = [28, 55, 110, 210, 410, 730, 1200];
const petLevels = [1, 3, 7, 12, 20, 32, 50];
export const species = drafts.map(([id, name, form, rarity, group, colors, personality, ability], index) => ({
  id, name, form, rarity, group, colors, personality, ability, index, starter: index < petRules.starterCount,
  price: petPrices[rarity] + (index % 5) * (2 + 3 * rarity), level: petLevels[rarity], multiplier: baseMultipliers[rarity],
  favorite: ['pomar', 'racao', 'fruta', 'granola', 'horta', 'racao'][index % 6],
}));
export type PetSpecies = typeof species[number];
export const bySpecies = new Map(species.map(item => [item.id, item]));

export type EquipmentSlot = 'cabeca' | 'pescoco' | 'corpo' | 'costas' | 'patas' | 'aura';
export type ItemUse = 'food' | 'hygiene' | 'tonic' | 'ascension' | 'equip' | 'place' | 'vehicle' | 'scene' | 'adopt';
type Section = [id: string, category: string, model: string, use: ItemUse, base: number, names: [string, string, string], slot?: EquipmentSlot];
const sections: Section[] = [
  ['racao', 'Alimentos básicos', 'bowl', 'food', 3, ['Ração crocante', 'Biscoito caseiro', 'Grãos tostados']],
  ['horta', 'Alimentos naturais', 'fruit', 'food', 4, ['Cenoura', 'Mamão', 'Melancia']],
  ['pomar', 'Frutas especiais', 'fruit', 'food', 6, ['Pitanga', 'Caju', 'Goiaba']],
  ['granola', 'Rações e alimentos premium', 'bowl', 'food', 9, ['Mistura de aveia', 'Ração de trilha', 'Petisco de quinoa']],
  ['fruta', 'Alimentos lendários', 'fruit', 'food', 13, ['Maçã de âmbar', 'Pera de aurora', 'Fruta-lua']],
  ['vitamina', 'Vitaminas virtuais', 'potion', 'tonic', 10, ['Vitamina de trilha', 'Néctar de treino', 'Tônico de energia']],
  ['pocao', 'Poções e elixires', 'potion', 'tonic', 24, ['Elixir lunar', 'Poção de foco', 'Néctar estelar']],
  ['cristal', 'Cristais evolutivos', 'crystal', 'tonic', 28, ['Quartzo violeta', 'Topázio solar', 'Cristal de maré']],
  ['ascensao', 'Itens de ascensão', 'crystal', 'ascension', 105, ['Prisma de ascensão', 'Selo de aurora', 'Coração celestial']],
  ['higiene', 'Higiene', 'potion', 'hygiene', 5, ['Sabonete de aveia', 'Escova macia', 'Kit de banho']],
  ['cama', 'Camas', 'bed', 'place', 12, ['Cama de ninho', 'Colchonete', 'Rede acolchoada']],
  ['brinquedo', 'Brinquedos', 'toy', 'place', 8, ['Bola de pista', 'Túnel de brincar', 'Pião de pet']],
  ['roupa', 'Roupas', 'shirt', 'equip', 17, ['Camiseta', 'Colete', 'Uniforme'], 'corpo'],
  ['fantasia', 'Fantasias', 'hat', 'equip', 19, ['Chapéu de explorador', 'Touca de festival', 'Coroa de papel'], 'cabeca'],
  ['armadura', 'Armaduras', 'shield', 'equip', 27, ['Placa de guardião', 'Armadura leve', 'Peitoral de cristal'], 'corpo'],
  ['colar', 'Acessórios', 'ring', 'equip', 11, ['Coleira', 'Amuleto', 'Lenço'], 'pescoco'],
  ['oculos', 'Óculos e coroas', 'hat', 'equip', 14, ['Óculos de trilha', 'Coroa', 'Viseira'], 'cabeca'],
  ['mochila', 'Mochilas, capas e asas', 'wing', 'equip', 22, ['Mochila', 'Capa', 'Asas decorativas'], 'costas'],
  ['calcado', 'Calçados', 'boot', 'equip', 14, ['Botas', 'Polainas', 'Sapatos de salto'], 'patas'],
  ['movel', 'Móveis', 'furniture', 'place', 14, ['Mesa baixa', 'Banco de madeira', 'Estante']],
  ['decor', 'Decorações', 'crystal', 'place', 10, ['Escultura', 'Luminária', 'Fonte']],
  ['casa', 'Casas', 'house', 'place', 40, ['Casa solar', 'Chalé ventilado', 'Loft verde']],
  ['mansao', 'Mansões', 'house', 'place', 96, ['Residência panorâmica', 'Mansão-jardim', 'Palacete']],
  ['comercio', 'Construções comerciais', 'house', 'place', 55, ['Pavilhão de serviços', 'Galeria de bairro', 'Loja solar']],
  ['jardim', 'Jardins', 'garden', 'place', 10, ['Jardim de ervas', 'Jardim de polinizadores', 'Estufa']],
  ['piscina', 'Piscinas', 'pool', 'place', 20, ['Piscina rasa', 'Piscina de treino', 'Lago artificial']],
  ['parque', 'Parques e treinamento', 'toy', 'place', 22, ['Parque de cordas', 'Área de obstáculos', 'Pátio de treinamento']],
  ['veiculo', 'Veículos', 'car', 'vehicle', 29, ['Carrinho elétrico', 'Van solar', 'Buggy']],
  ['moto', 'Motocicletas', 'bike', 'vehicle', 27, ['Motoneta', 'Moto de trilha', 'Scooter elétrica']],
  ['esportivo', 'Carros esportivos', 'car', 'vehicle', 65, ['Cupê elétrico', 'Roadster', 'Gran turismo']],
  ['helicoptero', 'Helicópteros', 'heli', 'vehicle', 95, ['Helicóptero de resgate', 'Girocóptero', 'Táxi aéreo']],
  ['aviao', 'Aviões', 'plane', 'vehicle', 105, ['Avião solar', 'Planador', 'Monomotor']],
  ['barco', 'Barcos', 'boat', 'vehicle', 57, ['Canoa', 'Veleiro', 'Catamarã']],
  ['tech', 'Tecnologia', 'crystal', 'equip', 33, ['Cristal de dados', 'Núcleo de energia', 'Projetor de bolso'], 'aura'],
  ['magia', 'Magia', 'crystal', 'equip', 43, ['Aura de neblina', 'Círculo mágico', 'Artefato de luz'], 'aura'],
  ['ambiente', 'Cenários, pisos e paredes', 'garden', 'scene', 23, ['Piso de madeira', 'Parede mineral', 'Cenário de jardim']],
  ['sazonal', 'Itens sazonais', 'garden', 'place', 25, ['Lanterna de festa', 'Arranjo de primavera', 'Pinheiro de inverno']],
  ['lendario', 'Itens lendários', 'crystal', 'equip', 64, ['Diadema ancestral', 'Coroa de constelação', 'Cristal do guardião'], 'cabeca'],
];
const themes = [
  { name: 'de Ipê', color: 0xe9ac49 }, { name: 'da Mata', color: 0x63a786 }, { name: 'da Maré', color: 0x52b2d2 },
  { name: 'do Crepúsculo', color: 0x9c78cb }, { name: 'de Aurora', color: 0xea8e9a }, { name: 'do Zênite', color: 0xf4ca77 },
];
export interface ShopItem {
  id: string; name: string; category: string; collection: string; model: string; use: ItemUse; price: number;
  level: number; rarity: number; variant: number; color: number; description: string; xp: number; power: number;
  slot?: EquipmentSlot; speciesId?: string;
}

function describe(use: ItemUse, xp: number, power: number, slot?: EquipmentSlot) {
  switch (use) {
    case 'food': return `Recupera ${power} de alimentação e concede ${xp} XP ao consumir. Afinidade da espécie rende 15% de XP extra.`;
    case 'hygiene': return `Recupera ${power} de higiene e concede ${xp} XP ao usar.`;
    case 'tonic': return `Concede ${xp} XP de treinamento e ${power}% de bônus temporário por 30 minutos.`;
    case 'ascension': return 'Consumido no ritual quando o pet atingir os requisitos de ascensão.';
    case 'equip': return `Encaixe ${slot}. Aumenta em ${power}% o bônus de FinCoins enquanto equipado no pet principal.`;
    case 'place': return `Objeto posicionável na residência. Ao interagir, melhora o bem-estar em ${power} pontos.`;
    case 'scene': return 'Personaliza o piso, as paredes e a iluminação da residência.';
    case 'vehicle': return `Veículo para os passeios. Recupera ${power} de felicidade por passeio com o veículo ativo.`;
    default: return '';
  }
}

export const products: ShopItem[] = sections.flatMap(([collection, category, model, use, base, names, slot]) =>
  themes.flatMap(({ name: theme, color }, tier) => names.map((name, form) => {
    const rarity = Math.min(6, tier + (collection === 'lendario' || use === 'ascension' ? 2 : 0));
    const price = base * (tier + 1) + form * Math.max(1, Math.round(base / 6));
    const xp = use === 'food' ? 10 + price * 3 : use === 'tonic' ? 25 + price * 4 : use === 'hygiene' ? 8 + tier * 5 : 0;
    const power = use === 'equip' ? 2 + 2 * tier + form : use === 'tonic' ? 3 + tier + form : 12 + 3 * tier + form * 2;
    return {
      id: collection + '-' + (1 + tier * 3 + form), name: name + ' ' + theme, category, collection, model, use, slot,
      price, level: Math.min(55, 1 + 4 * tier + (use === 'ascension' ? 15 : 0)),
      rarity, variant: form, color, description: describe(use, xp, power, slot), xp, power,
    };
  })));
export const shop: ShopItem[] = [...species.map(item => ({
  id: 'pet-' + item.id, name: item.name, category: 'Pets colecionáveis', collection: 'pet', model: 'pet', use: 'adopt' as const,
  price: item.price, level: item.level, rarity: item.rarity, variant: item.index, color: item.colors[0], xp: 0,
  power: item.multiplier, speciesId: item.id, description: item.personality + ' · ' + item.ability + '.',
})), ...products];
export const shopById = new Map(shop.map(item => [item.id, item]));
export const training = [
  ['basico', 'Treinamento básico', 1, 0, 30, 95], ['agilidade', 'Treinamento avançado', 8, 6, 60, 290],
  ['circuito', 'Circuito de obstáculos', 15, 11, 105, 580], ['habilidade', 'Treinamento de habilidades', 22, 17, 150, 970],
  ['inteligencia', 'Treinamento de inteligência', 30, 25, 210, 1550], ['magico', 'Treinamento mágico', 45, 38, 280, 2500],
  ['lendario', 'Treinamento lendário', 65, 58, 380, 4200], ['divino', 'Treinamento divino', 85, 85, 510, 6500],
].map(([id, name, level, price, seconds, xp]) => ({
  id: String(id), name: String(name), level: Number(level), price: Number(price), seconds: Number(seconds), xp: Number(xp),
}));

export const stations = [
  { id: 'petshop', name: 'Pet Shop', level: 1, action: 'shop', model: 'house', color: 0xbe92d6 },
  { id: 'academia', name: 'Academia de treinamento', level: 1, action: 'train', model: 'house', color: 0x838bd3 },
  { id: 'spa', name: 'Spa animal', level: 1, action: 'bath', model: 'pool', color: 0x7bc7cf },
  { id: 'parque', name: 'Parque de diversões', level: 1, action: 'play', model: 'toy', color: 0xe5a761 },
  { id: 'hotel', name: 'Hotel para pets', level: 1, action: 'vacation', model: 'house', color: 0xcd9685 },
  { id: 'restaurante', name: 'Restaurante animal', level: 1, action: 'feed', model: 'house', color: 0xabaa5a },
  { id: 'pesquisa', name: 'Centro de pesquisa evolutiva', level: 3, action: 'evolution', model: 'house', color: 0x7e93c7 },
  { id: 'laboratorio', name: 'Laboratório de poções', level: 4, action: 'tonics', model: 'house', color: 0xad85bc },
  { id: 'santuario', name: 'Santuário lendário', level: 6, action: 'collections', model: 'house', color: 0xe8bf69 },
  { id: 'templo', name: 'Templo da ascensão', level: 8, action: 'ascend', model: 'house', color: 0xab8bd4 },
  { id: 'resort', name: 'Resort para pets', level: 10, action: 'rest', model: 'pool', color: 0x6bb5ce },
] as const;
