const profissaoService = require('../services/profissaoService');

async function listarProfissoes(req, res) {
    try {
        const profissoes = await profissaoService.listarProfissoes();

        return res.status(200).json({
            profissoes: profissoes
        });

    } catch (error) {
        console.error('Erro ao consultar profissões:', error);

        return res.status(500).json({
            error: 'Erro ao consultar as profissões.'
        });
    }
}

module.exports = {
    listarProfissoes
};