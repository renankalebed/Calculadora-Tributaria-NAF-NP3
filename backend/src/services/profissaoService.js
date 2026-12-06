const prisma = require('../config/prisma');

async function listarProfissoes() {
    const profissoes = await prisma.profissao.findMany({
        orderBy: {
            nome: 'asc'
        }
    });

    return profissoes;
}

module.exports = {
    listarProfissoes
};