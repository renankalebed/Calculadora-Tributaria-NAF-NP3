
const simulacaoService = require('../services/simulacaoService');

// Tratamento dos erros da simulação
function tratarErro(error, res) {
  console.error('Erro na simulação:', error.message);

  if (error.status === 401) {
    return res.status(401).json({
      error: error.message
    });
  }

  const errosValidacao = [
    'Profissão obrigatória.',
    'Profissão não encontrada.',
    'A receita bruta acumulada deve ser maior que zero.',
    'Receita bruta acumulada inválida.',
    'Fator R obrigatório para esta profissão.'
  ];

  if (
    errosValidacao.includes(error.message) ||
    error.message.startsWith('Valor inválido para') ||
    error.message.startsWith('A renda mensal deve ser') ||
    error.message.endsWith('é obrigatório.')
  ) {
    return res.status(400).json({
      error: error.message
    });
  }

  return res.status(500).json({
    error: 'Erro interno ao processar a simulação.'
  });
}

const simulacaoController = {

  // POST /api/simulacoes
  create: async (req, res) => {
    try {
      const userId = req.userId;

      const {
        profissaoId,
        rendaMensal,
        custosMensais = 0,
        receitaBruta12m,
        folhaPagamento12m,
        ano = 2026
      } = req.body;

      if (
        typeof profissaoId !== 'string' ||
        !profissaoId.trim()
      ) {
        return res.status(400).json({
          error: 'Profissão obrigatória.'
        });
      }

      if (
        rendaMensal === undefined ||
        rendaMensal === null
      ) {
        return res.status(400).json({
          error: 'Renda mensal obrigatória.'
        });
      }

      if (!Number.isInteger(Number(ano))) {
        return res.status(400).json({
          error: 'Ano tributário inválido.'
        });
      }

      const dados = {
        profissaoId,
        rendaMensal,
        custosMensais,
        receitaBruta12m,
        folhaPagamento12m,
        ano: Number(ano)
      };

      const simulacao =
        await simulacaoService.criarSimulacao(
          dados,
          userId
        );

      return res.status(201).json({
        message: 'Simulação realizada e salva com sucesso!',
        simulacao
      });

    } catch (error) {
      return tratarErro(error, res);
    }
  },

  // GET /api/simulacoes
  history: async (req, res) => {
    try {
      const userId = req.userId;

      const historico =
        await simulacaoService.listarSimulacoes(userId);

      return res.status(200).json(historico);

    } catch (error) {
      return tratarErro(error, res);
    }
  }

};

module.exports = simulacaoController;
