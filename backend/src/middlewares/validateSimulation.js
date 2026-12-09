const prisma = require('../config/prisma');
const { HttpError } = require('./errorMiddleware');

function decimal(valor) {
    if (typeof valor === 'string' && !/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(valor.trim())) return NaN;
    if (typeof valor !== 'number' && typeof valor !== 'string') return NaN;
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : NaN;
}

async function validateSimulation(req, res, next) {
    try {
        if (typeof req.userId !== 'string' || !req.userId.trim()) {
            throw new HttpError(401, 'Usuário não autenticado.');
        }
        const body = req.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            throw new HttpError(400, 'Envie os dados da simulação em JSON.');
        }

        const renda = decimal(body.rendaMensal);
        if (!(renda > 0 && renda <= 15000)) {
            throw new HttpError(400, 'A renda mensal deve ser maior que zero e de até R$ 15.000,00.');
        }
        const custos = body.custosMensais === undefined ? 0 : decimal(body.custosMensais);
        if (!(custos >= 0)) {
            throw new HttpError(400, 'Informe custos mensais válidos, iguais ou maiores que zero.');
        }

        if (typeof body.profissaoId !== 'string' || !body.profissaoId.trim()) {
            throw new HttpError(400, 'Informe o ID de uma profissão cadastrada.');
        }
        const profissaoId = body.profissaoId.trim();
        const profissao = await prisma.profissao.findUnique({
            where: { id: profissaoId },
            select: { utilizaFatorR: true },
        });
        if (!profissao) throw new HttpError(400, 'Profissão não encontrada.');

        if (profissao.utilizaFatorR && (body.folhaPagamento12m == null || body.receitaBruta12m == null)) {
            throw new HttpError(400, 'Informe a receita bruta e a folha dos últimos 12 meses para o Fator R.');
        }
        if (body.folhaPagamento12m != null && !(decimal(body.folhaPagamento12m) >= 0)) {
            throw new HttpError(400, 'A folha de pagamento dos últimos 12 meses não pode ser negativa.');
        }
        if (body.receitaBruta12m != null && !(decimal(body.receitaBruta12m) > 0)) {
            throw new HttpError(400, 'A receita bruta dos últimos 12 meses deve ser maior que zero.');
        }

        req.body.profissaoId = profissaoId;
        return next();
    } catch (error) {
        return next(error);
    }
}

module.exports = validateSimulation;
