const historico = require('../services/historicoService');
const { HttpError } = require('../middlewares/errorMiddleware');

function proteger(handler) {
    return async (req, res, next) => {
        try {
            if (typeof req.userId !== 'string' || !req.userId.trim()) {
                throw new HttpError(401, 'Usuário não autenticado.');
            }
            await handler(req, res);
        } catch (error) {
            next(error);
        }
    };
}

const listar = proteger(async (req, res) => {
    res.json(await historico.listar(req.userId));
});

const consultar = proteger(async (req, res) => {
    const simulacao = await historico.consultar(req.userId, req.params.id);
    if (!simulacao) throw new HttpError(404, 'Simulação não encontrada.');
    res.json(simulacao);
});

const excluir = proteger(async (req, res) => {
    if (!(await historico.excluir(req.userId, req.params.id))) {
        throw new HttpError(404, 'Simulação não encontrada.');
    }
    res.status(204).end();
});

module.exports = { listar, consultar, excluir };
