
const prisma = require('../config/prisma');

// ======================================================
// FUNÇÕES AUXILIARES E VALIDAÇÕES
// ======================================================

function arredondar(valor) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function converterNumero(valor, campo) {
  if (
    valor === null ||
    valor === undefined ||
    typeof valor === 'boolean' ||
    String(valor).trim() === ''
  ) {
    throw new Error(`${campo} é obrigatório.`);
  }

  const numero = Number(valor);

  if (!Number.isFinite(numero) || numero < 0) {
    throw new Error(`Valor inválido para ${campo}.`);
  }

  return numero;
}

// ======================================================
// CONSULTA DOS PARÂMETROS TRIBUTÁRIOS
// ======================================================

async function buscarParametrosTributarios(ano = 2026) {
  const parametros = await prisma.parametroTributario.findUnique({
    where: {
      ano: Number(ano)
    },
    include: {
      faixas: {
        orderBy: { numeroFaixa: 'asc' }
      },
      faixasIrpf: {
        orderBy: { numeroFaixa: 'asc' }
      }
    }
  });

  if (!parametros) {
    throw new Error('Parâmetros tributários não encontrados.');
  }

  return parametros;
}

// ======================================================
// FATOR R
// ======================================================

function calcularFatorR({
  folhaPagamento12m,
  receitaBruta12m
}) {
  const folha = converterNumero(
    folhaPagamento12m,
    'Folha de pagamento dos últimos 12 meses'
  );

  const receita = converterNumero(
    receitaBruta12m,
    'Receita bruta dos últimos 12 meses'
  );

  if (receita <= 0) {
    throw new Error(
      'A receita bruta acumulada deve ser maior que zero.'
    );
  }

  return folha / receita;
}

// ======================================================
// IDENTIFICAÇÃO DO ANEXO
// ======================================================

function identificarAnexo(profissao, fatorR, parametros) {
  if (!profissao.utilizaFatorR) {
    return profissao.anexoPrincipal;
  }

  if (fatorR === null || fatorR === undefined) {
    throw new Error('Fator R obrigatório para esta profissão.');
  }

  const limite = converterNumero(
    parametros.fatorRMinimo,
    'Limite do Fator R'
  );

  const anexo = fatorR >= limite
    ? profissao.anexoPrincipal
    : profissao.anexoFatorRInferior;

  if (!anexo) {
    throw new Error('Anexo tributário não configurado.');
  }

  return anexo;
}

// ======================================================
// ALÍQUOTA EFETIVA DO SIMPLES NACIONAL
// ======================================================

function calcularAliquotaEfetiva(
  profissao,
  anexo,
  receitaBruta12m,
  parametros
) {
  // Prioriza a simplificação expressa nas diretivas.
  const aliquotaAcademica =
    parametros.regrasCbsIbs
      ?.aliquotasAcademicasPJ
      ?.[profissao.codigo]
      ?.[anexo];

  if (aliquotaAcademica !== undefined) {
    return converterNumero(
      aliquotaAcademica,
      'Alíquota acadêmica'
    );
  }

  // Nos demais casos, utiliza as faixas do banco.
  const receita = converterNumero(
    receitaBruta12m,
    'Receita bruta dos últimos 12 meses'
  );

  if (receita <= 0) {
    throw new Error('Receita bruta acumulada inválida.');
  }

  const faixa = parametros.faixas.find(item =>
    item.anexo === anexo &&
    receita >= Number(item.faturamentoMinimo) &&
    receita <= Number(item.faturamentoMaximo)
  );

  if (!faixa) {
    throw new Error(
      `Faixa tributária do Anexo ${anexo} não encontrada.`
    );
  }

  const aliquotaNominal = Number(faixa.aliquotaNominal);
  const parcelaDeduzir = Number(faixa.parcelaDeduzir);

  const aliquotaEfetiva =
    ((receita * aliquotaNominal) - parcelaDeduzir) / receita;

  return Math.max(0, aliquotaEfetiva);
}

// ======================================================
// IRPF SIMPLIFICADO - DIRETIVAS DO PROFESSOR
// ======================================================

function calcularIrpfSimplificado(base, parametros) {
  const regras = parametros.regrasIrpf?.simplificado;

  if (!regras) {
    throw new Error('Regras simplificadas do IRPF ausentes.');
  }

  let aliquota = 0;

  if (base > regras.limiteFaixaIntermediaria) {
    aliquota = regras.aliquotaSuperior;
  } else if (base > regras.isencaoMensal) {
    aliquota = regras.aliquotaIntermediaria;
  }

  return {
    base,
    aliquota,
    valor: arredondar(base * aliquota)
  };
}

// ======================================================
// REDUTOR LEGAL DO IRPF - LEI 15.270/2025
// ======================================================

function calcularRedutorIrpf(
  rendimentoTributavel,
  impostoOriginal,
  parametros
) {
  const regras = parametros.regrasIrpf?.redutor;

  if (!regras) {
    throw new Error('Parâmetros do redutor IRPF ausentes.');
  }

  let reducao = 0;

  if (rendimentoTributavel <= regras.limiteIsencao) {
    reducao = regras.reducaoMaxima;
  } else if (rendimentoTributavel <= regras.limiteReducao) {
    reducao =
      regras.constante -
      regras.coeficiente * rendimentoTributavel;
  }

  return arredondar(
    Math.min(impostoOriginal, Math.max(0, reducao))
  );
}

// ======================================================
// IRPF PROGRESSIVO COM REDUTOR LEGAL
// ======================================================

function calcularIrpfLegal(
  rendimentoTributavel,
  baseCalculo,
  parametros
) {
  const base = Math.max(0, arredondar(baseCalculo));

  const faixa = parametros.faixasIrpf.find(item =>
    base >= Number(item.baseMinima) &&
    (
      item.baseMaxima === null ||
      base <= Number(item.baseMaxima)
    )
  );

  if (!faixa) {
    throw new Error('Faixa do IRPF não encontrada.');
  }

  const aliquota = Number(faixa.aliquota);
  const parcelaDeduzir = Number(faixa.parcelaDeduzir);

  const impostoOriginal = arredondar(
    Math.max(0, base * aliquota - parcelaDeduzir)
  );

  const redutor = calcularRedutorIrpf(
    rendimentoTributavel,
    impostoOriginal,
    parametros
  );

  return {
    base,
    aliquota,
    parcelaDeduzir,
    impostoOriginal,
    redutor,
    valor: arredondar(impostoOriginal - redutor)
  };
}

// ======================================================
// CÁLCULO DA PESSOA FÍSICA
// ======================================================

function calcularPessoaFisica(renda, custos, parametros) {
  const aliquotaInss = converterNumero(
    parametros.regrasInss?.aliquotaPessoaFisica,
    'Alíquota INSS PF'
  );

  const inss = arredondar(renda * aliquotaInss);

  const baseIrpf = arredondar(
    Math.max(0, renda - inss - custos)
  );

  // Metodologia acadêmica, conforme o PDF.
  const irpf = calcularIrpfSimplificado(
    baseIrpf,
    parametros
  );

  // Cenário legal complementar, sem misturar metodologias.
  // Pressupõe que os custos informados sejam dedutíveis.
  const descontoSimplificado = converterNumero(
    parametros.regrasIrpf?.descontoSimplificadoMensal,
    'Desconto simplificado'
  );

  const baseLegal = Math.max(
    0,
    renda - Math.max(inss + custos, descontoSimplificado)
  );

  const irpfLegal = calcularIrpfLegal(
    renda,
    baseLegal,
    parametros
  );

  const totalImpostos = arredondar(inss + irpf.valor);

  const rendaLiquida = arredondar(
    renda - custos - totalImpostos
  );

  return {
    inss,
    irpf: irpf.valor,
    totalImpostos,
    rendaLiquida,

    memoria: [
      {
        tributo: 'INSS PF',
        baseCalculo: renda,
        aliquota: aliquotaInss,
        valor: inss
      },
      {
        tributo: 'IRPF simplificado',
        baseCalculo: baseIrpf,
        aliquota: irpf.aliquota,
        valor: irpf.valor
      }
    ],

    irpfLegalComplementar: irpfLegal
  };
}

// ======================================================
// CÁLCULO DA PESSOA JURÍDICA
// ======================================================

function calcularPessoaJuridica({
  renda,
  custos,
  profissao,
  receitaBruta12m,
  fatorR,
  parametros
}) {
  const anexo = identificarAnexo(
    profissao,
    fatorR,
    parametros
  );

  const aliquotaEfetiva = calcularAliquotaEfetiva(
    profissao,
    anexo,
    receitaBruta12m,
    parametros
  );

  const simples = arredondar(renda * aliquotaEfetiva);

  const lucroLiquido = arredondar(
    renda - simples - custos
  );

  const regrasDividendos = parametros.regrasDividendos;

  const limiteDividendos = converterNumero(
    regrasDividendos?.limiteIsencao,
    'Limite de dividendos'
  );

  const aliquotaDividendos = converterNumero(
    regrasDividendos?.aliquotaExcedente,
    'Alíquota de dividendos'
  );

  // Simplificação acadêmica das diretivas.
  const excedente = Math.max(
    0,
    lucroLiquido - limiteDividendos
  );

  const impostoDividendos = arredondar(
    excedente * aliquotaDividendos
  );

  const totalImpostos = arredondar(
    simples + impostoDividendos
  );

  const rendaLiquida = arredondar(
    renda - custos - totalImpostos
  );

  return {
    anexo,
    fatorR,
    aliquotaEfetiva,
    simples,
    impostoDividendos,
    totalImpostos,
    rendaLiquida,

    memoria: [
      {
        tributo: 'Simples Nacional',
        anexo,
        baseCalculo: renda,
        aliquota: aliquotaEfetiva,
        valor: simples
      },
      {
        tributo: 'Dividendos - metodologia acadêmica',
        baseCalculo: excedente,
        aliquota: aliquotaDividendos,
        valor: impostoDividendos
      }
    ]
  };
}

// ======================================================
// TRANSIÇÃO CBS E IBS - 2026
// ======================================================

function calcularTransicaoCbsIbs(renda, parametros) {
  const regras = parametros.regrasCbsIbs;

  if (!regras) {
    throw new Error('Parâmetros CBS e IBS ausentes.');
  }

  const aliquotaCBS = converterNumero(
    regras.cbsAliquotaTransicao,
    'Alíquota CBS'
  );

  const aliquotaIBS = converterNumero(
    regras.ibsAliquotaTransicao,
    'Alíquota IBS'
  );

  return {
    natureza: 'Informativo',
    aplicadoAoTotal: false,

    observacao:
      'Valores nominais ilustrativos da transição de 2026. ' +
      'Não acrescentados ao DAS do Simples Nacional.',

    cbs: {
      tributo: 'CBS',
      baseIlustrativa: renda,
      aliquota: aliquotaCBS,
      valorIlustrativo: arredondar(renda * aliquotaCBS)
    },

    ibs: {
      tributo: 'IBS',
      baseIlustrativa: renda,
      aliquota: aliquotaIBS,
      valorIlustrativo: arredondar(renda * aliquotaIBS)
    }
  };
}

// ======================================================
// CÁLCULO COMPARATIVO PF X PJ
// ======================================================

async function calcularComparativo(dados) {
  const {
    profissaoId,
    rendaMensal,
    custosMensais = 0,
    receitaBruta12m,
    folhaPagamento12m,
    ano = 2026
  } = dados;

  if (!profissaoId) {
    throw new Error('Profissão obrigatória.');
  }

  const parametros = await buscarParametrosTributarios(ano);

  const profissao = await prisma.profissao.findUnique({
    where: { id: profissaoId }
  });

  if (!profissao) {
    throw new Error('Profissão não encontrada.');
  }

  const renda = converterNumero(
    rendaMensal,
    'Renda mensal'
  );

  const custos = converterNumero(
    custosMensais,
    'Custos mensais'
  );

  const limiteRenda = converterNumero(
    parametros.limiteRendaMensal,
    'Limite de renda mensal'
  );

  if (renda <= 0 || renda > limiteRenda) {
    throw new Error(
      `A renda mensal deve ser maior que zero e até ${limiteRenda}.`
    );
  }

  let fatorR = null;

  if (profissao.utilizaFatorR) {
    fatorR = calcularFatorR({
      folhaPagamento12m,
      receitaBruta12m
    });
  }

  const pf = calcularPessoaFisica(
    renda,
    custos,
    parametros
  );

  const pj = calcularPessoaJuridica({
    renda,
    custos,
    profissao,
    receitaBruta12m,
    fatorR,
    parametros
  });

  const transicaoTributaria = calcularTransicaoCbsIbs(
    renda,
    parametros
  );

  const diferenca = arredondar(
    Math.abs(pf.rendaLiquida - pj.rendaLiquida)
  );

  let melhorOpcao = 'Empate';

  if (pj.rendaLiquida > pf.rendaLiquida) {
    melhorOpcao = 'Pessoa Jurídica (PJ)';
  } else if (pf.rendaLiquida > pj.rendaLiquida) {
    melhorOpcao = 'Pessoa Física (PF)';
  }

  return {
    profissaoId: profissao.id,
    profissao: profissao.nome,
    parametroId: parametros.id,
    ano: Number(ano),

    rendaMensal: renda,
    custosMensais: custos,

    receitaBruta12m: receitaBruta12m == null
      ? null
      : converterNumero(receitaBruta12m, 'Receita acumulada'),

    folhaPagamento12m: folhaPagamento12m == null
      ? null
      : converterNumero(folhaPagamento12m, 'Folha acumulada'),

    fatorR,
    anexoAplicado: pj.anexo,
    aliquotaEfetiva: pj.aliquotaEfetiva,

    impostoPF: pf.totalImpostos,
    impostoPJ: pj.totalImpostos,

    rendaLiquidaPF: pf.rendaLiquida,
    rendaLiquidaPJ: pj.rendaLiquida,

    simplesNacional: pj.simples,

    melhorOpcao,
    economiaMensal: diferenca,
    diferencaRendaLiquida: diferenca,

    memoriaCalculo: {
      metodologia: 'Estimativa acadêmica NAF 2026',
      pf: pf.memoria,
      pj: pj.memoria,

      irpfLegalComplementar: pf.irpfLegalComplementar,

      transicaoTributaria,

      observacoes: [
        'INSS PF calculado conforme simplificação acadêmica.',
        'Redutor legal apresentado em cenário complementar.',
        'CBS e IBS apresentados de forma informativa.',
        'Custos considerados dedutíveis no cenário complementar.',
        'Regras não detalhadas nas diretivas exigem validação.'
      ]
    }
  };
}

// ======================================================
// EXPORTAÇÃO DAS FUNÇÕES
// ======================================================

module.exports = {
  buscarParametrosTributarios,
  calcularFatorR,
  identificarAnexo,
  calcularAliquotaEfetiva,
  calcularIrpfSimplificado,
  calcularRedutorIrpf,
  calcularIrpfLegal,
  calcularPessoaFisica,
  calcularPessoaJuridica,
  calcularTransicaoCbsIbs,
  calcularComparativo
};
