const express = require('express');
const router = express.Router();

const calculoController = require('../controllers/calculoController');
const authMiddleware = require('../middlewares/authMiddleware');

router.use(authMiddleware);

router.post('/', calculoController.create);

router.get('/historico', calculoController.history);

module.exports = router;
