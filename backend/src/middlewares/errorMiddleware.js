class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function errorMiddleware(error, req, res, next) {
    if (res.headersSent) return next(error);

    if (error instanceof HttpError && [400, 401, 404].includes(error.status)) {
        return res.status(error.status).json({ error: error.message });
    }
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'JSON inválido.' });
    }
    if (error.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Corpo da requisição muito grande.' });
    }

    console.error('Erro inesperado na API:', error);
    return res.status(500).json({ error: 'Erro interno do servidor.' });
}

module.exports = { HttpError, errorMiddleware };
