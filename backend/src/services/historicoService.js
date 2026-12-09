const prisma = require('../config/prisma');
const {
    listarSimulacoes,
    serializarSimulacao,
} = require('./simulacaoService');

async function consultar(userId, id) {
    const simulacao = await prisma.simulacao.findFirst({ where: { userId, id } });
    return simulacao ? serializarSimulacao(simulacao) : null;
}

async function excluir(userId, id) {
    const { count } = await prisma.simulacao.deleteMany({ where: { userId, id } });
    return count === 1;
}

module.exports = { listar: listarSimulacoes, consultar, excluir };
