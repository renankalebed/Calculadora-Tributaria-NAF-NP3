require('dotenv').config();

const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const calculoRoutes = require('./routes/calculoRoutes');

const profissaoRoutes = require('./routes/profissaoRoutes');
const parametroRoutes = require('./routes/parametroRoutes');
const simulacaoRoutes = require('./routes/simulacaoRoutes');

const app = express();

const PORT = process.env.BACKEND_PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/auth', authRoutes);
app.use('/calculos', calculoRoutes);

app.use('/api/profissoes', profissaoRoutes);
app.use('/api/parametros', parametroRoutes);
app.use('/api/simulacoes', simulacaoRoutes);

app.get('/', (req, res) => {
    res.json({
        status: "Sucesso",
        message: "Backend da Calculadora NAF funcionando!"
    });
});

app.get('/health', (req, res) => {
    res.status(200).json({
        status: "OK",
        message: "Servidor funcionando!"
    });
});

app.listen(PORT, () => {
    console.log(`Servidor Express rodando na porta ${PORT}`);
});
