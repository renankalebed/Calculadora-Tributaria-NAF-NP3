
const express = require('express');
const router = express.Router();

const simulacaoController = require(
  '../controllers/simulacaoController'
);

const authMiddleware = require(
  '../middlewares/authMiddleware'
);

const historicoController = require('../controllers/historicoController');
const validateSimulation = require('../middlewares/validateSimulation');

// Todas as simulações exigem autenticação.
router.use(authMiddleware);

// Criar uma nova simulação.
router.post('/', validateSimulation, simulacaoController.create);

// Consultar histórico de simulações.
router.get('/', historicoController.listar);

// Compatibilidade com a rota de histórico anterior.
router.get('/historico', historicoController.listar);

router.get('/:id', historicoController.consultar);
router.delete('/:id', historicoController.excluir);

module.exports = router;
