const prisma = require('../config/prisma');

async function buscarParametrosPorAno(ano) {
    const parametros = await prisma.parametroTributario.findUnique({
        where: {
            ano: Number(ano)
        },
        include: {
            faixas: {
                orderBy: [
                    { anexo: 'asc' },
                    { numeroFaixa: 'asc' }
                ]
            }
        }
    });

    return parametros;
}

module.exports = {
    buscarParametrosPorAno
};
