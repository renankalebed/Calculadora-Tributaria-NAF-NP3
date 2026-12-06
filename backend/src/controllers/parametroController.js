const parametroService = require('../services/parametroService');

async function buscarParametros(req, res) {
    try {
        // Recebe o ano enviado pela URL
        const { ano } = req.query;

        // Verifica se o ano foi informado
        if (!ano) {
            return res.status(400).json({
                error: 'O ano deve ser informado.'
            });
        }

        // Verifica se o ano possui um formato válido
        if (!/^\d{4}$/.test(ano)) {
            return res.status(400).json({
                error: 'Informe um ano válido com quatro dígitos.'
            });
        }

        // Chama o Service para consultar o banco
        const parametros = await parametroService.buscarParametrosPorAno(ano);

        // Verifica se existem parâmetros cadastrados
        if (!parametros) {
            return res.status(404).json({
                error: `Nenhum parâmetro tributário encontrado para o ano ${ano}.`
            });
        }

        // Retorna os parâmetros encontrados
        return res.status(200).json(parametros);

    } catch (error) {
        console.error('Erro ao buscar parâmetros tributários:', error);

        return res.status(500).json({
            error: 'Erro interno ao consultar os parâmetros tributários.'
        });
    }
}

module.exports = {
    buscarParametros
};