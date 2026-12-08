
const prisma = require('../config/prisma');
const calculoService = require('./calculoService');

// ======================================================
// CONVERSÃO DOS VALORES DECIMAIS DO PRISMA
// ======================================================

function serializarSimulacao(simulacao) {
  const resultado = { ...simulacao };

  const camposNumericos = [
    'rendaMensal',
    'custosMensais',
    'receitaBruta12m',
    'folhaPagamento12m',
    'rendaLiquidaPF',
    'rendaLiquidaPJ',
    'diferencaRendaLiquida',
    'fatorR',
    'aliquotaEfetiva',
    'faturamento',
    'custos',
    'proLabore',
    'impostoPF',
    'impostoPJ',
    'economiaMensal',
    'simplesNacional',
    'inssProLabore'
  ];

  for (const campo of camposNumericos) {
    if (
      resultado[campo] !== null &&
      resultado[campo] !== undefined
    ) {
      resultado[campo] = Number(resultado[campo]);
    }
  }

  return resultado;
}

// ======================================================
// CRIAR E SALVAR SIMULAÇÃO
// ======================================================

async function criarSimulacao(dados, userId) {
  if (!userId) {
    const erro = new Error('Usuário não autenticado.');
    erro.status = 401;
    throw erro;
  }

  // Executa os cálculos no serviço tributário.
  const resultado = await calculoService.calcularComparativo(
    dados
  );

  // Salva o resultado no PostgreSQL.
  const simulacao = await prisma.simulacao.create({
    data: {
      userId,

      // Relacionamentos
      profissaoId: resultado.profissaoId,
      parametroId: resultado.parametroId,

      // Dados de entrada
      ano: resultado.ano,
      rendaMensal: resultado.rendaMensal,
      custosMensais: resultado.custosMensais,

      receitaBruta12m: resultado.receitaBruta12m,
      folhaPagamento12m: resultado.folhaPagamento12m,

      // Fator R e enquadramento
      fatorR: resultado.fatorR,
      anexoAplicado: resultado.anexoAplicado,
      aliquotaEfetiva: resultado.aliquotaEfetiva,

      // Resultado Pessoa Física e Pessoa Jurídica
      rendaLiquidaPF: resultado.rendaLiquidaPF,
      rendaLiquidaPJ: resultado.rendaLiquidaPJ,
      diferencaRendaLiquida: resultado.diferencaRendaLiquida,

      impostoPF: resultado.impostoPF,
      impostoPJ: resultado.impostoPJ,

      simplesNacional: resultado.simplesNacional,

      melhorOpcao: resultado.melhorOpcao,
      economiaMensal: resultado.economiaMensal,

      // Memória completa do cálculo
      memoriaCalculo: resultado.memoriaCalculo,

      // Campos legados para compatibilidade
      tipoProfissao: resultado.profissao,
      faturamento: resultado.rendaMensal,
      custos: resultado.custosMensais
    }
  });

  return serializarSimulacao(simulacao);
}

// ======================================================
// CONSULTAR HISTÓRICO DO USUÁRIO
// ======================================================

async function listarSimulacoes(userId) {
  if (!userId) {
    const erro = new Error('Usuário não autenticado.');
    erro.status = 401;
    throw erro;
  }

  const simulacoes = await prisma.simulacao.findMany({
    where: {
      userId
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  return simulacoes.map(serializarSimulacao);
}

// ======================================================
// EXPORTAÇÃO
// ======================================================

module.exports = {
  criarSimulacao,
  listarSimulacoes,
  serializarSimulacao
};
