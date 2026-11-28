import type { CalculationUnit } from '../contracts.ts';
import type { ContentStep } from './schema.ts';

type Calculation = Extract<ContentStep, { kind: 'calculation' }>;
type Values = [number, number, number, number];
type Measures = [string, string, string, string];
type Figure = [question: string, value: number, reasoning: string, unit?: CalculationUnit];

export interface CaseModel {
  measures: Measures;
  format?: (value: number, index: number) => string;
  figures(values: Values): Figure[];
}

const currencyFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const decimalFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
export const brl = (value: number) => currencyFormat.format(value);
const num = (value: number) => decimalFormat.format(value);
const pct = (value: number) => num(value) + '%';

export function calculation(id: string, tag: string, context: string, [question, value, reasoning, unit = 'brl']: Figure): Calculation {
  const magnitude = Math.abs(value);
  const correct = Math.sign(value) * Math.round((magnitude + Number.EPSILON * Math.max(1, magnitude)) * 100);
  if (!Number.isSafeInteger(correct)) throw new Error('Cálculo inválido em ' + id);
  const shown = unit === 'brl' ? brl(correct / 100) : unit === 'percent' ? pct(correct / 100) : num(correct / 100);
  return { id, kind: 'calculation', tags: [tag], unit, correct, prompt: context + ' ' + question, explanation: reasoning + ' Resultado: ' + shown + '.' };
}

export const cashFlow: CaseModel = {
  measures: ['Valor disponível no início', 'Entradas confirmadas', 'Pagamentos previstos', 'Pagamento adicional no cenário'],
  figures([initial, received, spent, extra]) {
    const available = initial + received;
    const balance = available - spent;
    return [
      ['Quanto fica disponível antes dos pagamentos?', available, brl(initial) + ' de início + ' + brl(received) + ' de entradas.'],
      ['Qual é o saldo depois dos pagamentos previstos?', balance, 'Subtraia ' + brl(spent) + ' de ' + brl(available) + '.'],
      ['Quanto sai ao incluir também o pagamento adicional?', spent + extra, 'Some ' + brl(spent) + ' e ' + brl(extra) + '.'],
      ['Com tudo pago, qual é o saldo incluindo a saída adicional?', balance - extra, 'Desconte ' + brl(extra) + ' do saldo de ' + brl(balance) + '.'],
      ['Qual percentual das entradas confirmadas os pagamentos previstos representam? Arredonde para duas casas.', spent * 100 / received,
        'Divida ' + brl(spent) + ' por ' + brl(received) + ' e multiplique por 100.', 'percent'],
      ['Para pagar somente as despesas previstas e terminar com o saldo inicial, de quanto precisam ser as entradas?', spent,
        'Se o saldo final for igual ao inicial, as entradas precisam igualar as saídas previstas.'],
    ];
  },
};

export const installments: CaseModel = {
  measures: ['Preço à vista', 'Valor de cada parcela', 'Quantidade de parcelas', 'Custo extra no parcelamento'],
  format: (value, index) => index === 2 ? num(value) : brl(value),
  figures([cash, payment, months, fee]) {
    const total = payment * months;
    return [
      ['Quanto somam as parcelas, antes do custo extra?', total, num(months) + ' parcelas de ' + brl(payment) + '.'],
      ['Qual percentual do preço à vista representa o custo extra sozinho? Arredonde para duas casas.', fee * 100 / cash,
        'Divida o custo extra pelo preço à vista e multiplique por 100.', 'percent'],
      ['Quanto custa a compra parcelada, incluindo a cobrança adicional?', total + fee, 'Some a cobrança de ' + brl(fee) + ' ao total das parcelas.'],
      ['Qual é a diferença entre parcelar com a cobrança adicional e pagar à vista?', total + fee - cash,
        'Subtraia o preço à vista de ' + brl(total + fee) + ', o custo completo do parcelamento.'],
      ['Após pagar a primeira parcela, quanto resta em parcelas, sem incluir a cobrança adicional?', total - payment,
        'Subtraia uma parcela de ' + brl(payment) + ' do total parcelado.'],
      ['Qual seria a parcela teórica para igualar o preço à vista, mantendo o mesmo prazo e custo extra? Arredonde para duas casas.',
        (cash - fee) / months, 'Desconte o custo adicional do preço à vista e divida o restante pelo número de parcelas.'],
    ];
  },
};

export const reserve: CaseModel = {
  measures: ['Despesa mensal essencial', 'Valor já separado', 'Aporte mensal planejado', 'Meses de cobertura desejados'],
  format: (value, index) => index === 3 ? num(value) : brl(value),
  figures([cost, saved, deposit, months]) {
    const target = cost * months;
    const missing = Math.max(0, target - saved);
    return [
      ['Quanto corresponde a toda a cobertura desejada?', target, 'Multiplique ' + brl(cost) + ' por ' + num(months) + ' meses.'],
      ['Quanto ainda falta para a meta de cobertura?', missing, 'Subtraia ' + brl(saved) + ' da meta e use zero se ela já foi atingida.'],
      ['Quantos meses inteiros a reserva cobre hoje?', Math.floor(saved / cost), 'Divida o que já foi separado pela despesa mensal e conte apenas meses inteiros.', 'number'],
      ['Quanto estará separado depois de dois aportes, sem rendimentos ou retiradas?', saved + 2 * deposit,
        'Acrescente dois aportes de ' + brl(deposit) + ' ao que já foi guardado.'],
      ['Quantos aportes mensais completos são necessários para atingir a meta, sem rendimentos? Arredonde para cima.', Math.ceil(missing / deposit),
        'Divida o valor faltante pelo aporte mensal. Um último mês é necessário se sobrar uma fração.', 'number'],
      ['Se a despesa mensal aumentar 10%, qual será a nova meta para o mesmo prazo de cobertura?', target * 1.1,
        'Aumente o custo mensal e, portanto, o total de cobertura em 10%.'],
    ];
  },
};

export const interest: CaseModel = {
  measures: ['Capital inicial', 'Taxa ilustrativa por período', 'Quantidade de períodos', 'Encargo fixo ao final'],
  format: (value, index) => index === 1 ? pct(value) : index === 2 ? num(value) : brl(value),
  figures([capital, percent, periods, fee]) {
    const rate = percent / 100;
    const simple = capital * rate * periods;
    const compound = capital * (1 + rate) ** periods;
    return [
      ['Qual seria o juro do primeiro período, sem o encargo?', capital * rate, 'Multiplique o capital por ' + pct(percent) + '.'],
      ['Quanto seriam só os juros ao fim do prazo no regime simples?', simple, 'Nos juros simples, use capital × taxa × períodos.'],
      ['Qual seria o montante com juros simples e encargo somado?', capital + simple + fee, 'Some capital, juros simples e o encargo fixo.'],
      ['Qual seria o montante com juros compostos, antes do encargo? Arredonde apenas no fim.', compound,
        'Calcule o capital × (1 + taxa) elevado ao número de períodos.'],
      ['Quanto dos juros compostos excede os simples, antes do encargo?', compound - capital - simple,
        'Compare os dois montantes calculados sem arredondamento intermediário.'],
      ['Qual seria o custo acima do capital com juros compostos e encargo somado?', compound - capital + fee,
        'Some apenas o encargo fixo à diferença entre montante composto e capital.'],
    ];
  },
};

export const inflation: CaseModel = {
  measures: ['Preço anterior', 'Variação do preço', 'Renda anterior', 'Variação nominal da renda'],
  format: (value, index) => index % 2 === 1 ? pct(value) : brl(value),
  figures([price, inflationRate, income, growth]) {
    const newPrice = price * (1 + inflationRate / 100);
    const newIncome = income * (1 + growth / 100);
    return [
      ['Qual é o preço depois do reajuste?', newPrice, 'Multiplique o preço inicial por 1 + a taxa de reajuste.'],
      ['Quanto o preço mudou em reais?', newPrice - price, 'Subtraia o preço anterior do preço reajustado.'],
      ['Qual passa a ser a renda nominal depois do reajuste?', newIncome, 'Multiplique a renda inicial por 1 + a sua taxa de aumento.'],
      ['Usando a variação desse preço como referência, qual é a variação real da renda em porcentagem? Arredonde para duas casas.',
        ((1 + growth / 100) / (1 + inflationRate / 100) - 1) * 100, 'Divida o fator de reajuste da renda pelo fator de reajuste do preço. Subtraia 1 e multiplique por 100.', 'percent'],
      ['Quanto a renda deveria ser após o reajuste para acompanhar exatamente a variação do preço?', income * (1 + inflationRate / 100),
        'Aplique à renda inicial o mesmo fator de reajuste do preço.'],
      ['Quanto dois itens iguais passam a custar juntos depois do reajuste?', 2 * newPrice, 'Calcule o preço novo de uma unidade e multiplique por dois.'],
    ];
  },
};

export const portfolio: CaseModel = {
  measures: ['Valor inicial do ativo A', 'Valor inicial do ativo B', 'Variação ilustrativa do ativo A', 'Variação ilustrativa do ativo B'],
  format: (value, index) => index < 2 ? brl(value) : pct(value),
  figures([a, b, rateA, rateB]) {
    const changeA = a * rateA / 100;
    const changeB = b * rateB / 100;
    return [
      ['Qual parcela percentual do total inicial ficou no ativo A? Arredonde para duas casas.', a * 100 / (a + b),
        'Divida o valor de A pela soma inicial dos dois ativos e multiplique por 100.', 'percent'],
      ['Qual é a variação em reais apenas do ativo A? Use sinal negativo para perda.', changeA, 'Multiplique o valor inicial de A pela sua variação percentual.'],
      ['Quanto passa a valer o ativo B isoladamente?', b + changeB, 'Some a variação de B ao valor inicialmente alocado nele.'],
      ['Qual é a variação combinada em reais, sem custos? Use sinal negativo para perda.', changeA + changeB, 'Some os ganhos e perdas dos dois ativos.'],
      ['Qual o novo valor total dos dois ativos, sem custos?', a + b + changeA + changeB, 'Acrescente a variação combinada à soma inicial.'],
      ['Qual o retorno percentual da carteira sem custos? Arredonde para duas casas.', (changeA + changeB) * 100 / (a + b),
        'Divida a variação total pelo capital total inicial e multiplique por 100.', 'percent'],
    ];
  },
};

export const business: CaseModel = {
  measures: ['Preço de venda unitário', 'Custo variável por unidade', 'Quantidade vendida', 'Custo fixo do período'],
  format: (value, index) => index === 2 ? num(value) : brl(value),
  figures([price, cost, sold, fixed]) {
    const contribution = price - cost;
    return [
      ['Qual é a margem de contribuição por unidade, em reais?', contribution, 'Do preço unitário, subtraia só o custo variável unitário.'],
      ['Qual foi a receita bruta da venda dessas unidades?', price * sold, 'Multiplique o preço unitário pela quantidade vendida.'],
      ['Quanto somam os custos variáveis dessas vendas?', cost * sold, 'Multiplique o custo variável unitário pela quantidade.'],
      ['Qual resultado sobra após os custos informados? Use sinal negativo para prejuízo.', contribution * sold - fixed,
        'Multiplique a margem unitária pela quantidade e subtraia o custo fixo.'],
      ['Quantas unidades inteiras são necessárias para cobrir os custos fixos? Arredonde para cima.', Math.ceil(fixed / contribution),
        'Divida o custo fixo pela margem unitária e arredonde para cima.', 'number'],
      ['Mantidos os demais parâmetros, em quanto melhora o resultado ao vender cinco unidades a mais?', contribution * 5,
        'Cada nova unidade acrescenta uma margem unitária, pois o custo fixo se manteve.'],
    ];
  },
};

export const incomeGap: CaseModel = {
  measures: ['Despesa mensal projetada', 'Primeira renda mensal projetada', 'Segunda renda mensal projetada', 'Meses do período'],
  format: (value, index) => index === 3 ? num(value) : brl(value),
  figures([cost, first, second, months]) {
    const income = first + second;
    const gap = Math.max(cost - income, 0);
    return [
      ['Quanto somam as duas rendas por mês?', income, 'Some as duas fontes mensais.'],
      ['Quanto falta por mês para cobrir a despesa projetada?', gap, 'Subtraia a renda total da despesa. A falta é zero se sobrar dinheiro.'],
      ['Quanto somam as despesas durante todo o período?', cost * months, 'Multiplique o gasto mensal pelo número de meses.'],
      ['Quanto seria necessário complementar no período todo, sem rendimentos ou reajustes?', gap * months,
        'Multiplique a falta mensal pelo total de meses.'],
      ['Qual percentual da despesa é coberto pelas duas rendas? Arredonde para duas casas.', income * 100 / cost,
        'Divida a renda mensal total pela despesa e multiplique por 100.', 'percent'],
      ['Se usar apenas a primeira renda, quanto falta por mês?', Math.max(cost - first, 0), 'Subtraia a primeira renda da despesa mensal.'],
    ];
  },
};

export const budget: CaseModel = {
  measures: ['Renda líquida do mês', 'Gastos essenciais', 'Outros gastos', 'Valor planejado para guardar'],
  figures([income, essential, flexible, saving]) {
    const paid = essential + flexible;
    return [
      ['Quanto somam os gastos essenciais e os outros gastos?', paid, 'Some as duas categorias de gasto.'],
      ['Quanto sobra antes de separar o valor planejado para guardar? Use sinal negativo se faltar.', income - paid,
        'Subtraia as duas categorias de gasto da renda líquida.'],
      ['Qual é o resultado após separar também o valor planejado? Use sinal negativo se faltar.', income - paid - saving,
        'Desconte da renda o total de gastos e quanto se quer guardar.'],
      ['Que folga sobra para outros gastos após reservar a meta e os essenciais? Use zero se não houver folga.', Math.max(0, income - essential - saving),
        'Reserve primeiro os essenciais e a meta. O restante define o teto dos outros gastos.'],
      ['Qual porcentagem da renda líquida vai para os gastos essenciais? Arredonde para duas casas.', essential * 100 / income,
        'Divida os gastos essenciais pela renda líquida e multiplique por 100.', 'percent'],
      ['Se os outros gastos caírem 10%, quanto sobra a mais, mantendo o restante igual?', flexible / 10,
        'O ganho de saldo é igual à redução dos outros gastos.'],
    ];
  },
};

export const recurringSavings: CaseModel = {
  measures: ['Custo mensal atual', 'Custo mensal na alternativa', 'Custo único para mudar', 'Meses de comparação'],
  format: (value, index) => index === 3 ? num(value) : brl(value),
  figures([before, after, change, months]) {
    const eachMonth = before - after;
    return [
      ['Quanto a alternativa reduz o gasto em um mês normal?', eachMonth, 'Subtraia o custo novo do antigo.'],
      ['Quanto a opção atual custaria em todo o período?', before * months, 'Multiplique o custo atual pelo número de meses.'],
      ['Quanto a alternativa custa em todo o período, incluindo a mudança?', after * months + change,
        'Multiplique o custo mensal novo pelo prazo e some o pagamento único.'],
      ['Qual a economia líquida no período após pagar a mudança? Use sinal negativo se o custo aumentar.', eachMonth * months - change,
        'Some as economias mensais e desconte o custo de mudar.'],
      ['Qual o primeiro mês inteiro em que a economia acumulada pelo menos cobre a mudança?', Math.ceil(change / eachMonth),
        'Divida o custo da mudança pela economia mensal e arredonde para cima.', 'number'],
      ['Quanto o custo de mudar poderia atingir para a alternativa empatar com a atual no período?', eachMonth * months,
        'O custo de mudar pode chegar ao total que é poupado nas mensalidades.'],
    ];
  },
};

export const goals: CaseModel = {
  measures: ['Valor da meta', 'Quantia já separada', 'Aporte mensal previsto', 'Meses até o prazo'],
  format: (value, index) => index === 3 ? num(value) : brl(value),
  figures([target, saved, monthly, months]) {
    const left = Math.max(0, target - saved);
    const projected = saved + monthly * months;
    return [
      ['Quanto falta hoje para atingir a meta?', left, 'Desconte o saldo atual da meta e use zero se já atingiu o valor.'],
      ['Quanto estará disponível no prazo, sem juros ou retiradas?', projected, 'Some o que já guardou e todos os aportes esperados.'],
      ['Qual seria a sobra no prazo em relação à meta? Use sinal negativo se faltar.', projected - target,
        'Compare o total projetado com o valor da meta.'],
      ['Qual o menor aporte mensal, arredondado para cima ao centavo, que atinge a meta no prazo?', Math.ceil(left * 100 / months) / 100,
        'Divida a falta pelo número de meses e arredonde para cima ao centavo.'],
      ['Quantos aportes inteiros iguais ao previsto serão necessários? Arredonde para cima.', Math.ceil(left / monthly),
        'Divida a falta pelo aporte planejado e arredonde para cima.', 'number'],
      ['Que percentual da meta já está guardado? Arredonde para duas casas.', saved * 100 / target,
        'Divida o que já está guardado pelo valor da meta e multiplique por 100.', 'percent'],
    ];
  },
};

export const creditCard: CaseModel = {
  measures: ['Limite total do cartão', 'Limite já utilizado', 'Compra nova no cartão', 'Valor que será liberado após pagamento confirmado'],
  figures([limit, used, purchase, release]) {
    const available = limit - used;
    return [
      ['Qual é o limite disponível antes da compra e da liberação?', available, 'Subtraia o limite usado do limite total.'],
      ['Qual é o limite disponível após a liberação, sem fazer a compra?', available + release, 'Some o valor efetivamente liberado ao limite disponível de antes.'],
      ['Se a compra passar após a liberação, quanto do limite ficará ocupado?', used - release + purchase,
        'Desconte o que foi liberado e some a nova compra ao limite usado.'],
      ['Quanto ficará disponível após os dois eventos, se a compra for aprovada?', available + release - purchase,
        'Depois da liberação, subtraia também o valor da compra.'],
      ['Que percentual do limite total estava ocupado no início? Arredonde para duas casas.', used * 100 / limit,
        'Divida o limite usado pelo limite total e multiplique por 100.', 'percent'],
      ['Quanto faltaria de limite hoje para a compra, antes da liberação? Use zero se ela já couber.', Math.max(0, purchase - available),
        'Só há falta se a compra superar o limite disponível antes da liberação.'],
    ];
  },
};

export const fixedIncome: CaseModel = {
  measures: ['Capital aplicado no exemplo', 'Taxa hipotética por período', 'Quantidade de períodos', 'Descontos totais no resgate'],
  format: (value, index) => index === 1 ? pct(value) : index === 2 ? num(value) : brl(value),
  figures([capital, ratePercent, periods, deductions]) {
    const rate = ratePercent / 100;
    const total = capital * (1 + rate) ** periods;
    const gain = total - capital;
    return [
      ['Qual é o saldo bruto hipotético com capitalização composta, mantendo a taxa? Arredonde no fim.', total,
        'Multiplique o capital por (1 + taxa) elevado ao número de períodos.'],
      ['Quanto desse saldo é ganho bruto?', gain, 'Subtraia o capital original do saldo bruto.'],
      ['Quanto sobraria no resgate hipotético após os descontos informados?', total - deductions, 'Subtraia os descontos apenas do saldo bruto final.'],
      ['Qual seria o ganho líquido em relação ao capital?', gain - deductions, 'Do ganho bruto, retire os descontos aplicáveis ao exemplo.'],
      ['Qual seria a rentabilidade líquida em porcentagem sobre o capital? Arredonde para duas casas.', (gain - deductions) * 100 / capital,
        'Divida o ganho líquido pelo capital inicial e multiplique por 100.', 'percent'],
      ['Qual seria o saldo líquido se os descontos fossem dobrados, mantendo as demais hipóteses?', total - 2 * deductions,
        'Subtraia duas vezes o valor dos descontos do saldo bruto.'],
    ];
  },
};

export const unitPrice: CaseModel = {
  measures: ['Preço do pacote A', 'Conteúdo do pacote A em kg', 'Preço do pacote B', 'Conteúdo do pacote B em kg'],
  format: (value, index) => index % 2 === 0 ? brl(value) : num(value) + ' kg',
  figures([priceA, amountA, priceB, amountB]) {
    const unitA = priceA / amountA;
    const unitB = priceB / amountB;
    return [
      ['Qual é o preço por quilo no pacote A? Arredonde para duas casas.', unitA, 'Divida o preço do pacote A pelo seu peso em kg.'],
      ['Qual é o preço por quilo no pacote B? Arredonde para duas casas.', unitB, 'Use o preço e o peso do pacote B.'],
      ['Quanto o maior preço por quilo supera o menor? Arredonde para duas casas.', Math.abs(unitA - unitB),
        'Compare os dois preços por quilo e subtraia o menor do maior.'],
      ['Quanto custa comprar dois pacotes A e um pacote B?', priceA * 2 + priceB, 'Some duas vezes o preço de A com o preço de B.'],
      ['Quantos kg há em um pacote de cada tipo juntos?', amountA + amountB, 'Some o conteúdo em kg de um pacote A ao de um B.', 'number'],
      ['Ao preço por quilo de B, quanto valeria uma porção com exatamente o peso de A? Arredonde para duas casas.',
        unitB * amountA, 'Multiplique o preço por quilo de B pelo peso do pacote A.'],
    ];
  },
};

export const insurance: CaseModel = {
  measures: ['Prejuízo coberto apurado', 'Franquia fixa', 'Limite da indenização', 'Prêmio pago'],
  figures([damage, deductible, limit, premium]) {
    const indemnity = Math.min(Math.max(damage - deductible, 0), limit);
    return [
      ['Neste exemplo, quanto do prejuízo apurado supera a franquia, antes do limite da indenização?', Math.max(damage - deductible, 0),
        'Subtraia a franquia do prejuízo e use zero se não sobrar valor.'],
      ['Qual a indenização usando a regra deste exemplo, após a franquia e respeitado o limite?', indemnity,
        'Calcule a diferença entre prejuízo e franquia. Pague zero se for negativa, ou no máximo o limite informado.'],
      ['Depois da indenização, qual parte do prejuízo apurado fica com o segurado?', damage - indemnity,
        'Subtraia a indenização do prejuízo. O prêmio pago é um custo separado.'],
      ['Quanto é o custo do segurado, somando o prejuízo que ficou com ele e o prêmio?', damage - indemnity + premium,
        'Some o prêmio ao prejuízo não reembolsado.'],
      ['Que percentual do prejuízo apurado será indenizado neste exemplo? Arredonde para duas casas.', indemnity * 100 / damage,
        'Divida a indenização pelo prejuízo e multiplique por 100.', 'percent'],
      ['Qual seria a indenização apenas com o dobro do limite, mantendo a mesma franquia?', Math.min(Math.max(damage - deductible, 0), limit * 2),
        'Use o prejuízo menos a franquia, limitado ao novo teto.'],
    ];
  },
};

export const householdSharing: CaseModel = {
  measures: ['Renda líquida da primeira pessoa', 'Renda líquida da segunda pessoa', 'Despesas comuns atuais', 'Nova despesa comum'],
  figures([first, second, common, added]) {
    const income = first + second;
    const share = first / income;
    return [
      ['Quanto cada pessoa pagaria se dividissem as despesas comuns atuais igualmente?', common / 2, 'Divida o custo comum atual por dois.'],
      ['Que percentual da renda conjunta vem da primeira pessoa? Arredonde para duas casas.', share * 100,
        'Divida a primeira renda pela soma das duas e multiplique por 100.', 'percent'],
      ['Qual seria a parte atual da primeira pessoa se o rateio fosse proporcional à renda?', common * share,
        'Multiplique a despesa comum pela fração da renda da primeira pessoa em relação à renda conjunta.'],
      ['No rateio proporcional, quanto a parcela da segunda pessoa aumentaria com a nova despesa?', added * (1 - share),
        'Aplique à nova despesa a fração da renda da segunda pessoa.'],
      ['Qual é a despesa comum total depois da inclusão?', common + added, 'Some a despesa comum atual e a nova.'],
      ['Com o novo gasto, de quanto seria a parcela da segunda pessoa se dividissem igualmente?', (common + added) / 2,
        'Divida a soma da despesa atual e da nova por dois.'],
    ];
  },
};

export const equivalentRates: CaseModel = {
  measures: ['Capital usado na simulação', 'Taxa mensal hipotética da primeira opção', 'Taxa anual efetiva hipotética da segunda opção', 'Meses do comparativo curto'],
  format: (value, index) => index === 0 ? brl(value) : index === 3 ? num(value) : pct(value),
  figures([capital, monthlyPercent, annualPercent, months]) {
    const firstFactor = 1 + monthlyPercent / 100;
    const secondFactor = 1 + annualPercent / 100;
    return [
      ['Qual é a taxa anual efetiva equivalente à primeira opção? Arredonde para duas casas.', (firstFactor ** 12 - 1) * 100,
        'Eleve o fator mensal a doze, subtraia 1 e multiplique por 100.', 'percent'],
      ['Qual é a taxa mensal efetiva equivalente à segunda opção? Arredonde para duas casas.', (secondFactor ** (1 / 12) - 1) * 100,
        'Extraia a raiz de ordem 12 do fator anual, subtraia 1 e multiplique por 100.', 'percent'],
      ['Qual é o saldo da primeira opção depois de doze meses, sem encargos? Arredonde no fim.', capital * firstFactor ** 12,
        'Multiplique o capital pelo fator mensal da primeira opção elevado a doze.'],
      ['Qual é o saldo da segunda opção em um ano, sem encargos?', capital * secondFactor,
        'Multiplique o capital pelo fator anual da segunda opção.'],
      ['Qual seria o saldo da segunda opção apenas no prazo curto da ficha, supondo taxa equivalente estável? Arredonde no fim.',
        capital * secondFactor ** (months / 12), 'Eleve o fator anual à fração de ano da ficha e multiplique pelo capital.'],
      ['Em um ano, em quanto o saldo da primeira supera o da segunda? Use sinal negativo se for menor e arredonde no fim.',
        capital * (firstFactor ** 12 - secondFactor), 'Subtraia o saldo anual da segunda alternativa do saldo anual da primeira.'],
    ];
  },
};
