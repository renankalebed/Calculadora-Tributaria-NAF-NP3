const express = require('express');
const router = express.Router();

const parametroController = require('../controllers/parametroController');

router.get('/', parametroController.buscarParametros);

module.exports = router;