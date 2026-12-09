require('dotenv').config();

const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const calculoRoutes = require('./routes/calculoRoutes');
const profissaoRoutes = require('./routes/profissaoRoutes');
const parametroRoutes = require('./routes/parametrosRoutes');
const simulacaoRoutes = require('./routes/simulacaoRoutes');
const { errorMiddleware } = require('./middlewares/errorMiddleware');

const app = express();

app.use(express.json());
app.use(cors());

const PORT = process.env.BACKEND_PORT || 3000;

app.use('/auth', authRoutes);
app.use('/calculos', calculoRoutes);
app.use('/api/profissoes', profissaoRoutes);
app.use('/api/parametros', parametroRoutes);
app.use('/api/simulacoes', simulacaoRoutes);

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'Servidor funcionando!',
    });
});

app.use(errorMiddleware);

app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});
