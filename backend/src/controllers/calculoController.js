
const prisma = require('../config/prisma');
const simulacaoService = require('../services/simulacaoService');

function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(a\)/gi, '')
    .toLowerCase()
    .trim();
}

const calculoController = {

  // POST /calculos
  // Mantém compatibilidade com o frontend antigo.
  create: async (req, res) => {
    try {
      const userId = req.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Usuário não autenticado.'
        });
      }

      const {
        profissaoId,
        tipoProfissao,
        faturamento,
        rendaMensal,
        custos,
        custosMensais = 0,
        receitaBruta12m,
        folhaPagamento12m,
        ano = 2026
      } = req.body;

      if (!profissaoId && !tipoProfissao) {
        return res.status(400).json({
          error: 'Profissão obrigatória.'
        });
      }

      // Localiza a profissão pelo ID ou pelo slug antigo.
      const profissao = profissaoId
        ? await prisma.profissao.findUnique({
            where: { id: profissaoId }
          })
        : await prisma.profissao.findUnique({
            where: { slug: normalizar(tipoProfissao) }
          });

      if (!profissao) {
        return res.status(400).json({
          error: 'Profissão inválida ou não cadastrada.'
        });
      }

      const renda = rendaMensal ?? faturamento;
      const custo = custosMensais ?? custos ?? 0;

      if (renda === undefined || renda === null) {
        return res.status(400).json({
          error: 'Renda mensal obrigatória.'
        });
      }

      // Fator R exige os acumulados reais de 12 meses.
      if (
        profissao.utilizaFatorR &&
        (receitaBruta12m == null || folhaPagamento12m == null)
      ) {
        return res.status(400).json({
          error: 'Informe a receita bruta e a folha de pagamento dos últimos 12 meses.'
        });
      }

      // Encaminha todos os cálculos ao serviço centralizado.
      const simulacao = await simulacaoService.criarSimulacao({
        profissaoId: profissao.id,
        rendaMensal: renda,
        custosMensais: custo,
        receitaBruta12m,
        folhaPagamento12m,
        ano: Number(ano)
      }, userId);

      return res.status(201).json({
        message: 'Cálculo simulado e salvo com sucesso!',
        calculo: simulacao,

        detalhesNP2: {
          fatorRCalculado: simulacao.fatorR == null
            ? null
            : (simulacao.fatorR * 100).toFixed(2) + '%',

          anexoEnquadrado: simulacao.anexoAplicado
            ? `Anexo ${simulacao.anexoAplicado}`
            : null,

          proLaboreUtilizado: simulacao.proLabore,
          inssCalculado: simulacao.inssProLabore,
          simplesCalculado: simulacao.simplesNacional
        },

        memoriaCalculo: simulacao.memoriaCalculo
      });

    } catch (error) {
      console.error('Erro ao processar cálculo:', error);

      return res.status(error.status || 500).json({
        error: error.status
          ? error.message
          : 'Erro interno ao processar o cálculo tributário.'
      });
    }
  },

  // GET /calculos/historico
  history: async (req, res) => {
    try {
      if (!req.userId) {
        return res.status(401).json({
          error: 'Usuário não autenticado.'
        });
      }

      const historico =
        await simulacaoService.listarSimulacoes(req.userId);

      return res.status(200).json(historico);

    } catch (error) {
      console.error('Erro ao buscar histórico:', error);

      return res.status(error.status || 500).json({
        error: 'Erro ao buscar histórico de simulações.'
      });
    }
  }
};

module.exports = calculoController;
