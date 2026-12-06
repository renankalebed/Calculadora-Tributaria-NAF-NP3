
const express = require('express');
const router = express.Router();

const profissaoController = require('../controllers/profissaoController');

router.get('/', profissaoController.listarProfissoes);

module.exports = router;