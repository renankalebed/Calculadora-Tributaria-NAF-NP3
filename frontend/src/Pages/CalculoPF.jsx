import { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { useTheme } from "../context/ThemeContext";

function formatarMoeda(valor) {
  return Number(valor ?? 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function formatarPercentual(valor) {
  return `${(Number(valor ?? 0) * 100).toLocaleString("pt-BR", {
    maximumFractionDigits: 2
  })}%`;
}

function CalculoPF() {
  const { isDark } = useTheme();

  const classeCampo = `
  w-full border border-[var(--naf-border)]
  bg-[var(--naf-input)] text-[var(--naf-text)]
  px-4 py-2 rounded-xl
  focus:ring-2 focus:ring-naf-red
  outline-none transition duration-300
  placeholder:text-[var(--naf-muted)]
  `;
  const [renda, setRenda] = useState("");
  const [custos, setCustos] = useState("");
  const [receitaBruta12m, setReceitaBruta12m] = useState("");
  const [folhaPagamento12m, setFolhaPagamento12m] = useState("");

  const [profissoes, setProfissoes] = useState([]);
  const [profissaoId, setProfissaoId] = useState("");

  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [carregandoProfissoes, setCarregandoProfissoes] = useState(true);
  const [isVisible, setIsVisible] = useState(false);

  const [mostrarEmail, setMostrarEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [mensagemEnvio, setMensagemEnvio] = useState("");

  const [showTooltipRenda, setShowTooltipRenda] = useState(false);
  const [showTooltipCustos, setShowTooltipCustos] = useState(false);

  const token = localStorage.getItem("token");
  const navigate = useNavigate();

  const profissaoSelecionada = profissoes.find(
    (item) => item.id === profissaoId
  );

  const utilizaFatorR = Boolean(
    profissaoSelecionada?.utilizaFatorR
  );

  const memoriaPF = resultado?.memoriaCalculo?.pf || [];

  const itemINSS = memoriaPF.find(
    (item) => item.tributo === "INSS PF"
  );

  const itemIRPF = memoriaPF.find(
    (item) => item.tributo === "IRPF simplificado"
  );

  const irpfLegal =
    resultado?.memoriaCalculo?.irpfLegalComplementar;

  // Autenticação e carregamento das profissões.
  useEffect(() => {
    if (!token) {
      navigate("/");
      return;
    }

    let ativo = true;

    async function carregarProfissoes() {
      try {
        setCarregandoProfissoes(true);

        const response = await api.get("/api/profissoes");

        const lista = Array.isArray(response.data)
          ? response.data
          : response.data.profissoes;

        if (!Array.isArray(lista)) {
          throw new Error("Formato de profissões inválido.");
        }

        if (ativo) {
          setProfissoes(lista);

          const profissaoInicial =
            lista.find((item) => item.slug === "psicologo") ||
            lista[0];

          setProfissaoId(profissaoInicial?.id || "");
        }
      } catch (error) {
        console.error("Erro ao carregar profissões:", error);

        if (ativo) {
          setErro(
            error.response?.data?.error ||
            "Não foi possível carregar as profissões."
          );
        }
      } finally {
        if (ativo) {
          setCarregandoProfissoes(false);
        }
      }
    }

    carregarProfissoes();

    return () => {
      ativo = false;
    };
  }, [token, navigate]);

  // Animação original da página.
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 100);

    return () => clearTimeout(timer);
  }, []);

  const calcularIRPF = async () => {
    setErro("");
    setResultado(null);
    setMensagemEnvio("");

    const rendaNum = Number(renda);
    const custosNum = custos.trim() === "" ? 0 : Number(custos);
    const receitaNum = Number(receitaBruta12m);
    const folhaNum = Number(folhaPagamento12m);

    if (!profissaoId) {
      setErro("Selecione uma profissão.");
      return;
    }

    if (!renda || !Number.isFinite(rendaNum) || rendaNum <= 0) {
      setErro("Informe uma renda mensal válida.");
      return;
    }

    if (!Number.isFinite(custosNum) || custosNum < 0) {
      setErro("Informe despesas válidas.");
      return;
    }

    if (
      !receitaBruta12m ||
      !Number.isFinite(receitaNum) ||
      receitaNum <= 0
    ) {
      setErro("Informe a receita bruta dos últimos 12 meses.");
      return;
    }

    if (
      utilizaFatorR &&
      (
        folhaPagamento12m === "" ||
        !Number.isFinite(folhaNum) ||
        folhaNum < 0
      )
    ) {
      setErro("Informe a folha de pagamento dos últimos 12 meses.");
      return;
    }

    const dados = {
      profissaoId,
      rendaMensal: rendaNum,
      custosMensais: custosNum,
      receitaBruta12m: receitaNum,
      ano: 2026
    };

    if (utilizaFatorR) {
      dados.folhaPagamento12m = folhaNum;
    }

    try {
      setCarregando(true);

      // Toda a tributação é calculada no backend.
      const response = await api.post(
        "/api/simulacoes",
        dados
      );

      const simulacao = response.data.simulacao;

      if (!simulacao) {
        throw new Error("O servidor não retornou a simulação.");
      }

      setResultado(simulacao);
      setMostrarEmail(false);
      setMensagemEnvio("");

    } catch (error) {
      console.error("Erro ao calcular Pessoa Física:", error);

      setErro(
        error.response?.data?.error ||
        error.message ||
        "Erro ao processar a simulação no servidor."
      );
    } finally {
      setCarregando(false);
    }
  };

  const enviarEmail = () => {
    if (!email.includes("@")) {
      setMensagemEnvio("Por favor, insira um e-mail válido.");
      return;
    }

    setMensagemEnvio(
      "O envio por e-mail ainda não está integrado nesta versão."
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-[var(--naf-bg)] transition-colors duration-300">
      <Navbar />

      <main className="flex-grow flex flex-col items-center justify-center p-6">

        <div className={`w-full max-w-md bg-[var(--naf-surface)] rounded-3xl shadow-xl p-8 border border-[var(--naf-border)] transition-all duration-[700ms] ease-out delay-[100ms] ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"}`}>

          <h2 className={`text-2xl font-bold text-center mb-6 text-naf-white transition-all duration-[700ms] ease-out delay-[300ms] ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`}>
            Cálculo IR Pessoa Física
          </h2>

          <div className="space-y-4">

            {/* PROFISSÃO */}
            <div className="transition-all duration-[700ms]">
              <label className="block mb-1 text-sm font-medium text-naf-white">
                Profissão
              </label>

              <select
                value={profissaoId}
                onChange={(e) => {
                  setProfissaoId(e.target.value);
                  setResultado(null);
                  setErro("");
                }}
                disabled={carregandoProfissoes}
                className="w-full border border-naf-gray px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-red outline-none transition"
              >
                <option value="">
                  {carregandoProfissoes
                    ? "Carregando profissões..."
                    : "Selecione sua profissão"}
                </option>

                {profissoes.map((profissao) => (
                  <option key={profissao.id} value={profissao.id}>
                    {profissao.nome}
                  </option>
                ))}
              </select>
            </div>

            {/* RENDA MENSAL */}
            <div className={`transition-all duration-[700ms] delay-[500ms] ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`}>

              <div className="relative flex items-center gap-1 mb-1">

                <label className="text-sm font-medium text-naf-white">
                  Renda Mensal Bruta (R$)
                </label>

                <button
                  type="button"
                  className="text-naf-gray hover:text-naf-white focus:outline-none"
                  onMouseEnter={() => setShowTooltipRenda(true)}
                  onMouseLeave={() => setShowTooltipRenda(false)}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                </button>

                {showTooltipRenda && (
                  <div className="absolute z-10 w-64 p-3 text-sm text-white bg-naf-blue rounded-xl shadow-lg -top-2 left-full ml-2 border border-naf-gray/30">
                    É o valor total que você espera receber por mês com seu trabalho, antes dos descontos.
                  </div>
                )}

              </div>

              <input
                type="number"
                min="0"
                step="0.01"
                value={renda}
                onChange={(e) => setRenda(e.target.value)}
                placeholder="Ex: 3000"
                className="w-full border border-naf-gray px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-red outline-none transition hover:shadow-sm"
              />

            </div>

            {/* CUSTOS */}
            <div className={`transition-all duration-[700ms] delay-[600ms] ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`}>

              <div className="relative flex items-center gap-1 mb-1">

                <label className="text-sm font-medium text-naf-white">
                  Despesas Dedutíveis (Livro Caixa)
                </label>

                <button
                  type="button"
                  className="text-naf-gray hover:text-naf-white focus:outline-none"
                  onMouseEnter={() => setShowTooltipCustos(true)}
                  onMouseLeave={() => setShowTooltipCustos(false)}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                </button>

                {showTooltipCustos && (
                  <div className="absolute z-10 w-64 p-3 text-sm text-white bg-naf-blue rounded-xl shadow-lg -top-2 left-full ml-2 border border-naf-gray/30">
                    São os gastos essenciais para o trabalho, como aluguel, internet e energia.
                  </div>
                )}

              </div>

              <input
                type="number"
                min="0"
                step="0.01"
                value={custos}
                onChange={(e) => setCustos(e.target.value)}
                placeholder="Ex: 750"
                className="w-full border border-naf-gray px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-red outline-none transition hover:shadow-sm"
              />

            </div>

            {/* RECEITA BRUTA 12 MESES */}
            <div className="transition-all duration-[700ms]">

              <label className="block mb-1 text-sm font-medium text-naf-white">
                Receita Bruta dos Últimos 12 Meses (R$)
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={receitaBruta12m}
                onChange={(e) => setReceitaBruta12m(e.target.value)}
                placeholder="Ex: 120000"
                className="w-full border border-naf-gray px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-red outline-none transition"
              />

              <p className="text-xs text-gray-300 mt-1">
                Informe a receita efetivamente acumulada nos últimos 12 meses.
              </p>

            </div>

            {/* FOLHA DE PAGAMENTO - SOMENTE FATOR R */}
            {utilizaFatorR && (
              <div className="transition-all duration-[400ms]">

                <label className="block mb-1 text-sm font-medium text-naf-white">
                  Folha de Pagamento dos Últimos 12 Meses (R$)
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={folhaPagamento12m}
                  onChange={(e) => setFolhaPagamento12m(e.target.value)}
                  placeholder="Ex: 33600"
                  className="w-full border border-naf-gray px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-red outline-none transition"
                />

                <p className="text-xs text-gray-500 mt-1">
                  Inclua o pró-labore na folha acumulada, conforme as diretivas do projeto.
                </p>

              </div>
            )}

            {/* ERRO */}
            {erro && (
              <p className="text-naf-red text-sm mt-1 font-medium">
                {erro}
              </p>
            )}

            {/* BOTÃO */}
            <div className={`transition-all duration-[700ms] delay-[900ms] ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`}>

              <button
                onClick={calcularIRPF}
                disabled={carregando || carregandoProfissoes || !profissaoId}
                className="w-full bg-naf-blue text-white font-bold py-3 rounded-xl hover:bg-[#0c1825] hover:scale-105 transition-all duration-[400ms] ease-out shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {carregando ? "Calculando..." : "Calcular"}
              </button>

            </div>

            {/* RESULTADO */}
            {resultado && (
              <div className={`bg-gray-50 border border-naf-gray/20 rounded-xl shadow-inner mt-4 p-5 transition-all duration-[400ms] ${isVisible ? "opacity-100" : "opacity-0"}`}>

                <h3 className="font-bold text-naf-white mb-4">
                  Resultado da Pessoa Física
                </h3>

                <div className="space-y-2 text-sm text-naf-white">

                  <p>
                    <strong>Base de cálculo do IRPF:</strong>{" "}
                    {formatarMoeda(itemIRPF?.baseCalculo)}
                  </p>

                  <p>
                    <strong>Alíquota do IRPF simplificado:</strong>{" "}
                    {formatarPercentual(itemIRPF?.aliquota)}
                  </p>

                  <p>
                    <strong>INSS:</strong>{" "}
                    {formatarMoeda(itemINSS?.valor)}
                  </p>

                  <p>
                    <strong>IRPF simplificado:</strong>{" "}
                    {formatarMoeda(itemIRPF?.valor)}
                  </p>

                </div>

                <p className="text-lg font-bold text-naf-red mt-3 pt-3 border-t border-naf-gray/30">
                  Total de tributos PF: {formatarMoeda(resultado.impostoPF)}
                </p>

                <p className="text-sm font-bold text-naf-whtie mt-2">
                  Renda líquida estimada: {formatarMoeda(resultado.rendaLiquidaPF)}
                </p>

                {/* CENÁRIO LEGAL COMPLEMENTAR */}
                {irpfLegal && (
                  <div className="mt-5 pt-4 border-t border-naf-gray/30">

                    <h4 className="font-bold text-naf-white mb-3">
                      Cenário legal complementar do IRPF
                    </h4>

                    <div className="space-y-2 text-sm text-naf-white">

                      <p>
                        <strong>Base de cálculo:</strong>{" "}
                        {formatarMoeda(irpfLegal.base)}
                      </p>

                      <p>
                        <strong>Alíquota:</strong>{" "}
                        {formatarPercentual(irpfLegal.aliquota)}
                      </p>

                      <p>
                        <strong>Parcela a deduzir:</strong>{" "}
                        {formatarMoeda(irpfLegal.parcelaDeduzir)}
                      </p>

                      <p>
                        <strong>Imposto original:</strong>{" "}
                        {formatarMoeda(irpfLegal.impostoOriginal)}
                      </p>

                      <p>
                        <strong>Redutor aplicado:</strong>{" "}
                        {formatarMoeda(irpfLegal.redutor)}
                      </p>

                      <p className="font-bold text-naf-red">
                        IRPF após redutor: {formatarMoeda(irpfLegal.valor)}
                      </p>

                    </div>

                  </div>
                )}

                {/* OBSERVAÇÕES */}
                {resultado.memoriaCalculo?.observacoes?.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-naf-gray/30">
                    <p className="text-sm font-bold text-naf-white mb-2">
                      Observações do cálculo
                    </p>

                    <ul className="list-disc pl-5 space-y-1 text-xs text-gray-600">
                      {resultado.memoriaCalculo.observacoes.map(
                        (observacao, index) => (
                          <li key={index}>{observacao}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}

                {/* E-MAIL */}
                <div className="mt-5 pt-3 border-t border-naf-gray/30">

                  <p className="text-sm font-medium text-naf-white mb-3 text-center">
                    Deseja receber os resultados por e-mail?
                  </p>

                  <div className="flex gap-3 justify-center">

                    <button
                      onClick={() => setMostrarEmail(true)}
                      className="bg-naf-blue text-white px-5 py-2 rounded-xl hover:bg-[#0c1825] transition shadow-sm text-sm font-medium"
                    >
                      Sim, enviar
                    </button>

                    <button
                      onClick={() => setMostrarEmail(false)}
                      className="bg-white border border-naf-gray text-naf-white px-5 py-2 rounded-xl hover:bg-gray-100 transition shadow-sm text-sm font-medium"
                    >
                      Não, obrigado
                    </button>

                  </div>

                  {mostrarEmail && (
                    <div className="mt-4 space-y-3">

                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Digite seu e-mail"
                        className="w-full border border-naf-gray px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-red outline-none text-sm"
                      />

                      <button
                        onClick={enviarEmail}
                        className="w-full bg-naf-red text-white py-2 rounded-xl hover:bg-[#a62b18] transition text-sm font-bold shadow-sm"
                      >
                        Enviar resultados
                      </button>

                    </div>
                  )}

                  {mensagemEnvio && (
                    <p className="text-green-600 mt-3 text-sm font-bold text-center">
                      {mensagemEnvio}
                    </p>
                  )}

                </div>

              </div>
            )}

          </div>
        </div>

      </main>

      <Footer />
    </div>
  );
}

export default CalculoPF;