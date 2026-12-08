
/**
 * Seed inicial da Calculadora Tributária NAF.
 *
 * Parâmetros tributários de 2026.
 * Preserva os relacionamentos e o histórico existente.
 *
 * Os parâmetros acadêmicos são separados das regras legais.
 * As simplificações ainda precisam de validação final.
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const ANO = 2026;

// ======================================================
// PROFISSÕES
// ======================================================

const PROFISSOES = [
  {
    nome: 'Psicólogo',
    codigo: 'PSICOLOGO',
    slug: 'psicologo',
    utilizaFatorR: true,
    possuiFatorR: true,
    anexoPrincipal: 'III',
    anexoFatorRInferior: 'V'
  },
  {
    nome: 'Arquiteto',
    codigo: 'ARQUITETO',
    slug: 'arquiteto',
    utilizaFatorR: true,
    possuiFatorR: true,
    anexoPrincipal: 'III',
    anexoFatorRInferior: 'V'
  },
  {
    nome: 'Advogado',
    codigo: 'ADVOGADO',
    slug: 'advogado',
    utilizaFatorR: false,
    possuiFatorR: false,
    anexoPrincipal: 'IV',
    anexoFatorRInferior: null
  },
  {
    nome: 'Médico',
    codigo: 'MEDICO',
    slug: 'medico',
    utilizaFatorR: true,
    possuiFatorR: true,
    anexoPrincipal: 'III',
    anexoFatorRInferior: 'V'
  },
  {
    nome: 'Dentista',
    codigo: 'DENTISTA',
    slug: 'dentista',
    utilizaFatorR: true,
    possuiFatorR: true,
    anexoPrincipal: 'III',
    anexoFatorRInferior: 'V'
  }
];

// ======================================================
// PARÂMETROS TRIBUTÁRIOS DE 2026
// ======================================================

const PARAMETRO_2026 = {
  ano: ANO,
  salarioMinimo: '1621.00',
  aliquotaInssProLabore: '0.110000',
  fatorRMinimo: '0.280000',
  limiteRendaMensal: '15000.00',

  // IMPOSTO DE RENDA

  regrasIrpf: {
    status: 'PARAMETROS_CADASTRADOS',

    fonte: 'Lei 15.270/2025 e Diretivas NAF 2026',

    // Metodologia acadêmica do professor
    simplificado: {
      isencaoMensal: 5000,
      limiteFaixaIntermediaria: 7350,
      aliquotaIntermediaria: 0.15,
      aliquotaSuperior: 0.275
    },

    // Redutor previsto na legislação
    redutor: {
      limiteIsencao: 5000,
      limiteReducao: 7350,
      reducaoMaxima: 312.89,
      constante: 978.62,
      coeficiente: 0.133145
    },

    descontoSimplificadoMensal: 607.20,
    deducaoPorDependente: 189.59
  },

  // INSS

  regrasInss: {
    status: 'SIMPLIFICACAO_ACADEMICA',

    aliquotaPessoaFisica: 0.20,
    aliquotaProLaboreUsadaPeloProjeto: 0.11,

    salarioMinimo: 1621,
    tetoContribuicao: null,

    observacao:
      'INSS PF simplificado conforme as diretivas. ' +
      'Regras previdenciárias completas dependem de validação.'
  },

  // DIVIDENDOS

  regrasDividendos: {
    status: 'PARAMETROS_CADASTRADOS',

    limiteIsencao: 50000,
    aliquotaExcedente: 0.10,

    // Conforme as diretivas acadêmicas
    modoAcademico: 'EXCEDENTE',

    // Conforme a legislação
    modoLegal: 'TOTAL'
  },

  // CBS E IBS

  regrasCbsIbs: {
    status: 'PARAMETROS_CADASTRADOS',

    cbsAliquotaTransicao: 0.009,
    ibsAliquotaTransicao: 0.001,

    inicioVigencia: '2026-01-01',
    fimVigencia: '2026-12-31',

    aplicarAdicionalAoSimples: false,

    // Alíquotas simplificadas das diretivas acadêmicas.
    // Armazenadas no JSON existente para evitar
    // alterações adicionais no schema.prisma.

    aliquotasAcademicasPJ: {
      PSICOLOGO: {
        III: 0.06
      },
      ARQUITETO: {
        III: 0.06
      },
      ADVOGADO: {
        IV: 0.15
      }
    }
  },

  observacoesVigencia:
    'Parâmetros tributários de 2026. ' +
    'Simulações acadêmicas e estimativas, sem substituir ' +
    'orientação contábil profissional. ' +
    'As regras não contempladas integralmente nas diretivas ' +
    'dependem de validação complementar.'
};

// ======================================================
// TABELA PROGRESSIVA MENSAL DO IRPF DE 2026
// ======================================================

const FAIXAS_IRPF = [
  {
    numeroFaixa: 1,
    baseMinima: '0.00',
    baseMaxima: '2428.80',
    aliquota: '0.000000',
    parcelaDeduzir: '0.00'
  },
  {
    numeroFaixa: 2,
    baseMinima: '2428.81',
    baseMaxima: '2826.65',
    aliquota: '0.075000',
    parcelaDeduzir: '182.16'
  },
  {
    numeroFaixa: 3,
    baseMinima: '2826.66',
    baseMaxima: '3751.05',
    aliquota: '0.150000',
    parcelaDeduzir: '394.16'
  },
  {
    numeroFaixa: 4,
    baseMinima: '3751.06',
    baseMaxima: '4664.68',
    aliquota: '0.225000',
    parcelaDeduzir: '675.49'
  },
  {
    numeroFaixa: 5,
    baseMinima: '4664.69',
    baseMaxima: null,
    aliquota: '0.275000',
    parcelaDeduzir: '908.73'
  }
];

// ======================================================
// FAIXAS DO SIMPLES NACIONAL
// ======================================================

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

// ======================================================
// NORMALIZAÇÃO DE TEXTOS
// ======================================================

function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(a\)/gi, '')
    .toLowerCase()
    .trim();
}

// ======================================================
// EXECUÇÃO DO SEED
// ======================================================

async function main() {
  console.log('Iniciando seed tributário de 2026...');

  // Cadastro das profissões

  for (const profissao of PROFISSOES) {
    await prisma.profissao.upsert({
      where: {
        codigo: profissao.codigo
      },
      update: profissao,
      create: profissao
    });

    console.log(`Profissão cadastrada: ${profissao.nome}`);
  }

  // Cadastro dos parâmetros tributários

  const { ano, ...dadosParametro } = PARAMETRO_2026;

  const parametro = await prisma.parametroTributario.upsert({
    where: { ano },
    update: dadosParametro,
    create: PARAMETRO_2026
  });

  console.log(`Parâmetros tributários de ${ano} cadastrados.`);

  // Cadastro das faixas de IRPF

  for (const faixa of FAIXAS_IRPF) {
    await prisma.faixaIrpf.upsert({
      where: {
        parametroId_numeroFaixa: {
          parametroId: parametro.id,
          numeroFaixa: faixa.numeroFaixa
        }
      },

      update: faixa,

      create: {
        parametroId: parametro.id,
        ...faixa
      }
    });
  }

  console.log('Faixas do IRPF cadastradas.');

  // Cadastro das faixas dos anexos

  for (const [anexo, faixas] of Object.entries(FAIXAS_SIMPLES)) {
    for (const [
      numeroFaixa,
      faturamentoMinimo,
      faturamentoMaximo,
      aliquotaNominal,
      parcelaDeduzir
    ] of faixas) {

      const faixa = {
        faturamentoMinimo,
        faturamentoMaximo,
        aliquotaNominal,
        parcelaDeduzir
      };

      await prisma.faixaTributaria.upsert({
        where: {
          parametroId_anexo_numeroFaixa: {
            parametroId: parametro.id,
            anexo,
            numeroFaixa
          }
        },

        update: faixa,

        create: {
          parametroId: parametro.id,
          anexo,
          numeroFaixa,
          ...faixa
        }
      });
    }

    console.log(`Faixas do Anexo ${anexo} cadastradas.`);
  }

  // Preservação do histórico e dos relacionamentos antigos

  const profissoes = await prisma.profissao.findMany();

  const porNomeNormalizado = new Map(
    profissoes.map(p => [normalizar(p.nome), p.id])
  );

  const antigas = await prisma.simulacao.findMany({
    where: {
      profissaoId: null
    },
    select: {
      id: true,
      tipoProfissao: true
    }
  });

  for (const simulacao of antigas) {
    const profissaoId = porNomeNormalizado.get(
      normalizar(simulacao.tipoProfissao)
    );

    if (profissaoId) {
      await prisma.simulacao.update({
        where: {
          id: simulacao.id
        },
        data: {
          profissaoId
        }
      });
    }
  }

  // Não atribui retroativamente parâmetros de 2026
  // a simulações antigas de vigência desconhecida.

  console.log('Relacionamentos históricos verificados.');

  console.log('====================================');
  console.log('SEED CONCLUÍDO COM SUCESSO');
  console.log(`Ano: ${ANO}`);
  console.log(`Profissões: ${PROFISSOES.length}`);
  console.log(`Faixas IRPF: ${FAIXAS_IRPF.length}`);
  console.log(
    `Faixas Simples: ${Object.values(FAIXAS_SIMPLES).flat().length}`
  );
  console.log('====================================');
}

main()
  .catch(error => {
    console.error('Falha no seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
