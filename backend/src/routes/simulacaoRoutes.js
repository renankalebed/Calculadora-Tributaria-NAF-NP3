const express = require('express');
const router = express.Router();

const calculoController = require('../controllers/calculoController');
const authMiddleware = require('../middlewares/authMiddleware');

// Todas as rotas exigem autenticação
router.use(authMiddleware);

// Criar uma nova simulação tributária
router.post('/', calculoController.create);

// Consultar histórico de simulações
router.get('/historico', calculoController.history);

module.exports = router;
