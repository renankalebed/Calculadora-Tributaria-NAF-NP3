/**
 * Seed inicial da Calculadora Tributária NAF — responsabilidade do Membro 1.
 *
 * Idempotente: pode ser executado mais de uma vez.
 * Execute em backend/: npx prisma db seed
 *
 * ATENÇÃO: as diretivas recebidas não definem integralmente a tabela IRPF 2026,
 * redutor, INSS por categoria/teto, dividendos nem alíquotas de transição CBS/IBS.
 * Esses blocos são cadastrados com status PENDENTE_VALIDACAO_OFICIAL e valores
 * null, evitando inventar percentuais. As faixas de Simples e IRPF abaixo são
 * mantidas da implementação anterior e precisam de validação contábil/jurídica
 * antes de serem usadas como fonte definitiva de cálculo.
 */
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const ANO = 2026;

const PROFISSOES = [
  { nome: 'Psicólogo', codigo: 'PSICOLOGO', slug: 'psicologo', utilizaFatorR: false, possuiFatorR: false, anexoPrincipal: 'III', anexoFatorRInferior: null },
  { nome: 'Arquiteto', codigo: 'ARQUITETO', slug: 'arquiteto', utilizaFatorR: false, possuiFatorR: false, anexoPrincipal: 'III', anexoFatorRInferior: null },
  { nome: 'Advogado', codigo: 'ADVOGADO', slug: 'advogado', utilizaFatorR: false, possuiFatorR: false, anexoPrincipal: 'IV', anexoFatorRInferior: null },
  // O enquadramento médico/odontológico com Fator R acompanha a regra já
  // existente no controller; confirmar formalmente conforme o Anexo III do edital.
  { nome: 'Médico', codigo: 'MEDICO', slug: 'medico', utilizaFatorR: true, possuiFatorR: true, anexoPrincipal: 'III', anexoFatorRInferior: 'V' },
  { nome: 'Dentista', codigo: 'DENTISTA', slug: 'dentista', utilizaFatorR: true, possuiFatorR: true, anexoPrincipal: 'III', anexoFatorRInferior: 'V' },
];

const PARAMETRO_2026 = {
  ano: ANO,
  salarioMinimo: '1621.00',
  aliquotaInssProLabore: '0.110000',
  fatorRMinimo: '0.280000',
  limiteRendaMensal: null,
  regrasIrpf: {
    status: 'PENDENTE_VALIDACAO_OFICIAL',
    descricao: 'Cadastrar tabela mensal/anual, isenção, deduções legais e redutor de 2026 após validação oficial.',
    isencaoMensal: null,
    deducoes: null,
    redutor: null
  },
  regrasInss: {
    status: 'PARCIAL_PENDENTE_VALIDACAO',
    aliquotaProLaboreUsadaPeloProjeto: '0.110000',
    salarioMinimo: '1621.00',
    tetoContribuicao: null,
    faixasProgressivas: null,
    observacao: 'Confirmar faixas, teto e regras por categoria para 2026.'
  },
  regrasDividendos: {
    status: 'PENDENTE_VALIDACAO_OFICIAL',
    limiteIsencao: null,
    aliquotaExcedente: null
  },
  regrasCbsIbs: {
    status: 'PENDENTE_VALIDACAO_OFICIAL',
    cbsAliquotaTransicao: null,
    ibsAliquotaTransicao: null,
    inicioVigencia: null
  },
  observacoesVigencia: 'Parâmetros associados ao ano-calendário de 2026. Campos marcados como pendentes não devem ser usados em cálculo até validação.'
};

// Tabela progressiva que já existia no projeto; manter como provisória até
// confirmar a tabela de 2026 e o redutor aplicável.
const FAIXAS_IRPF_PROVISORIAS = [
  { numeroFaixa: 1, baseMinima: '0.00', baseMaxima: '2428.80', aliquota: '0.000000', parcelaDeduzir: '0.00' },
  { numeroFaixa: 2, baseMinima: '2428.81', baseMaxima: '2826.65', aliquota: '0.075000', parcelaDeduzir: '182.16' },
  { numeroFaixa: 3, baseMinima: '2826.66', baseMaxima: '3751.05', aliquota: '0.150000', parcelaDeduzir: '394.16' },
  { numeroFaixa: 4, baseMinima: '3751.06', baseMaxima: '4664.68', aliquota: '0.225000', parcelaDeduzir: '675.49' },
  { numeroFaixa: 5, baseMinima: '4664.69', baseMaxima: null, aliquota: '0.275000', parcelaDeduzir: '908.73' }
];

const FAIXAS_SIMPLES = {
  III: [
    [1, '0.00', '180000.00', '0.060000', '0.00'],
    [2, '180000.01', '360000.00', '0.112000', '9360.00'],
    [3, '360000.01', '720000.00', '0.135000', '17640.00'],
    [4, '720000.01', '1800000.00', '0.160000', '35640.00'],
    [5, '1800000.01', '3600000.00', '0.210000', '125640.00'],
    [6, '3600000.01', '4800000.00', '0.330000', '648000.00']
  ],
  IV: [
    [1, '0.00', '180000.00', '0.045000', '0.00'],
    [2, '180000.01', '360000.00', '0.090000', '8100.00'],
    [3, '360000.01', '720000.00', '0.102000', '12420.00'],
    [4, '720000.01', '1800000.00', '0.140000', '39780.00'],
    [5, '1800000.01', '3600000.00', '0.220000', '183780.00'],
    [6, '3600000.01', '4800000.00', '0.330000', '828000.00']
  ],
  V: [
    [1, '0.00', '180000.00', '0.155000', '0.00'],
    [2, '180000.01', '360000.00', '0.180000', '4500.00'],
    [3, '360000.01', '720000.00', '0.195000', '9900.00'],
    [4, '720000.01', '1800000.00', '0.205000', '17100.00'],
    [5, '1800000.01', '3600000.00', '0.230000', '62100.00'],
    [6, '3600000.01', '4800000.00', '0.305000', '540000.00']
  ]
};

function normalizar(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\(a\)/gi, '').toLowerCase().trim();
}

async function main() {
  for (const profissao of PROFISSOES) {
    await prisma.profissao.upsert({
      where: { codigo: profissao.codigo },
      update: profissao,
      create: profissao
    });
  }

  const { ano, ...dadosParametro } = PARAMETRO_2026;
  const parametro = await prisma.parametroTributario.upsert({
    where: { ano },
    update: dadosParametro,
    create: PARAMETRO_2026
  });

  for (const faixa of FAIXAS_IRPF_PROVISORIAS) {
    await prisma.faixaIrpf.upsert({
      where: { parametroId_numeroFaixa: { parametroId: parametro.id, numeroFaixa: faixa.numeroFaixa } },
      update: faixa,
      create: { parametroId: parametro.id, ...faixa }
    });
  }

  for (const [anexo, faixas] of Object.entries(FAIXAS_SIMPLES)) {
    for (const [numeroFaixa, faturamentoMinimo, faturamentoMaximo, aliquotaNominal, parcelaDeduzir] of faixas) {
      const faixa = { faturamentoMinimo, faturamentoMaximo, aliquotaNominal, parcelaDeduzir };
      await prisma.faixaTributaria.upsert({
        where: { parametroId_anexo_numeroFaixa: { parametroId: parametro.id, anexo, numeroFaixa } },
        update: faixa,
        create: { parametroId: parametro.id, anexo, numeroFaixa, ...faixa }
      });
    }
  }

  // Migra os registros antigos sem perder o histórico. O tipoProfissao original
  // permanece intacto e os relacionamentos novos são preenchidos quando possível.
  const profissoes = await prisma.profissao.findMany();
  const porNomeNormalizado = new Map(profissoes.map(p => [normalizar(p.nome), p.id]));
  const antigas = await prisma.simulacao.findMany({
    where: { profissaoId: null },
    select: { id: true, tipoProfissao: true }
  });
  for (const simulacao of antigas) {
    const profissaoId = porNomeNormalizado.get(normalizar(simulacao.tipoProfissao));
    if (profissaoId) {
      await prisma.simulacao.update({
        where: { id: simulacao.id },
        data: { profissaoId, parametroId: parametro.id, ano: ANO }
      });
    }
  }
  await prisma.simulacao.updateMany({
    where: { parametroId: null },
    data: { parametroId: parametro.id, ano: ANO }
  });

  console.log(`Seed ${ANO} concluído: ${PROFISSOES.length} profissões, ${Object.values(FAIXAS_SIMPLES).flat().length} faixas do Simples e ${FAIXAS_IRPF_PROVISORIAS.length} faixas IRPF provisórias.`);
}

main()
  .catch(error => {
    console.error('Falha no seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
