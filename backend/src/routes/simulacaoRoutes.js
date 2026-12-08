
const express = require('express');
const router = express.Router();

const simulacaoController = require(
  '../controllers/simulacaoController'
);

const authMiddleware = require(
  '../middlewares/authMiddleware'
);

// Todas as simulações exigem autenticação.
router.use(authMiddleware);

// Criar uma nova simulação.
router.post('/', simulacaoController.create);

// Consultar histórico de simulações.
router.get('/', simulacaoController.history);

// Compatibilidade com a rota de histórico anterior.
router.get('/historico', simulacaoController.history);

module.exports = router;
