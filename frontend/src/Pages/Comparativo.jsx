import { useEffect, useMemo, useState } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useNavigate } from "react-router-dom";
import html2pdf from "html2pdf.js";
import api from "../services/api";

const ANO_TRIBUTARIO = 2026;
const LIMITE_RENDA_MENSAL = 15000;

function formatarMoeda(valor) {
  return Number(valor ?? 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarPercentual(valor, casas = 2) {
  if (valor === null || valor === undefined || valor === "") return "Não se aplica";
  return `${(Number(valor) * 100).toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  })}%`;
}

function obterSiglaVencedora(melhorOpcao = "") {
  if (melhorOpcao.includes("(PJ)")) return "PJ";
  if (melhorOpcao.includes("(PF)")) return "PF";
  return "EMPATE";
}

export default function Comparativo() {
  const [profissoes, setProfissoes] = useState([]);
  const [profissaoId, setProfissaoId] = useState("");
  const [renda, setRenda] = useState("");
  const [custos, setCustos] = useState("0");
  const [receita12m, setReceita12m] = useState("");
  const [folha12m, setFolha12m] = useState("");
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState(null);
  const [carregandoProfissoes, setCarregandoProfissoes] = useState(true);
  const [calculando, setCalculando] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [showTooltipRenda, setShowTooltipRenda] = useState(false);
  const [showTooltipCustos, setShowTooltipCustos] = useState(false);
  const [mostrarEmail, setMostrarEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [mensagemEnvio, setMensagemEnvio] = useState("");
  const [gerandoPdf, setGerandoPdf] = useState(false);

  const token = localStorage.getItem("token");
  const navigate = useNavigate();

  const profissaoSelecionada = useMemo(
    () => profissoes.find((item) => item.id === profissaoId) || null,
    [profissoes, profissaoId]
  );

  // O serviço tributário usa exatamente a propriedade utilizaFatorR.
  const utilizaFatorR = Boolean(profissaoSelecionada?.utilizaFatorR);

  const siglaVencedora = resultado
    ? obterSiglaVencedora(resultado.melhorOpcao)
    : "";

  useEffect(() => {
    if (!token) {
      navigate("/");
      return;
    }

    let ativo = true;

    async function carregarProfissoes() {
      setCarregandoProfissoes(true);
      setErro("");

      try {
        const response = await api.get("/api/profissoes");
        const lista = Array.isArray(response.data)
          ? response.data
          : response.data?.profissoes || [];

        if (!ativo) return;

        setProfissoes(lista);

        if (lista.length > 0) {
          const psicologo = lista.find(
            (item) =>
              item.slug === "psicologo" ||
              item.codigo === "PSICOLOGO"
          );

          setProfissaoId((atual) => atual || psicologo?.id || lista[0].id);
        } else {
          setErro("Nenhuma profissão foi encontrada no banco de dados.");
        }
      } catch (error) {
        console.error("Erro ao carregar profissões:", error);
        if (ativo) {
          setErro(
            error.response?.data?.error ||
              "Não foi possível carregar as profissões. Verifique se o backend está funcionando."
          );
        }
      } finally {
        if (ativo) setCarregandoProfissoes(false);
      }
    }

    carregarProfissoes();

    return () => {
      ativo = false;
    };
  }, [token, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const handleRendaChange = (e) => {
    const valor = e.target.value;

    if (valor === "") {
      setRenda("");
      setErro("");
      return;
    }

    const numero = Number(valor);

    if (numero > LIMITE_RENDA_MENSAL) {
      setRenda(String(LIMITE_RENDA_MENSAL));
      setErro("O valor máximo permitido é R$ 15.000,00.");
      return;
    }

    setRenda(valor);
    setErro("");
  };

  const calcularComparativo = async () => {
    setErro("");
    setResultado(null);
    setMensagemEnvio("");

    if (!profissaoId) {
      setErro("Selecione uma profissão.");
      return;
    }

    const rendaNum = Number(renda);
    const custosNum = custos === "" ? 0 : Number(custos);
    const receita12mNum = Number(receita12m);
    const folha12mNum = Number(folha12m);

    if (!Number.isFinite(rendaNum) || rendaNum <= 0 || rendaNum > LIMITE_RENDA_MENSAL) {
      setErro("Informe uma renda mensal maior que zero e de até R$ 15.000,00.");
      return;
    }

    if (!Number.isFinite(custosNum) || custosNum < 0) {
      setErro("Informe custos mensais válidos. O valor não pode ser negativo.");
      return;
    }

    // O calculoService utiliza a receita acumulada para localizar a faixa do Simples,
    // inclusive para profissões que não utilizam Fator R.
    if (!Number.isFinite(receita12mNum) || receita12mNum <= 0) {
      setErro("Informe a receita bruta acumulada dos últimos 12 meses.");
      return;
    }

    if (
      utilizaFatorR &&
      (!Number.isFinite(folha12mNum) || folha12mNum < 0)
    ) {
      setErro("Informe a folha de pagamento dos últimos 12 meses, incluindo o pró-labore.");
      return;
    }

    const dados = {
      profissaoId,
      rendaMensal: rendaNum,
      custosMensais: custosNum,
      receitaBruta12m: receita12mNum,
      ano: ANO_TRIBUTARIO,
    };

    // Para profissões sem Fator R, o serviço não exige folha de pagamento.
    if (utilizaFatorR) {
      dados.folhaPagamento12m = folha12mNum;
    }

    setCalculando(true);

    try {
      const response = await api.post("/api/simulacoes", dados);
      const simulacao = response.data?.simulacao;

      if (!simulacao) {
        throw new Error("O backend não retornou os dados da simulação.");
      }

      setResultado(simulacao);
      setMostrarEmail(false);
      setMensagemEnvio("");
    } catch (error) {
      console.error("Erro ao gerar comparativo:", error);

      if (error.response?.status === 401) {
        setErro("Sua sessão expirou. Entre novamente no sistema.");
        navigate("/");
      } else {
        setErro(
          error.response?.data?.error ||
            error.message ||
            "Erro ao processar o comparativo no servidor."
        );
      }
    } finally {
      setCalculando(false);
    }
  };

  const gerarPDF = async () => {
    const elemento = document.getElementById("resultado-comparativo");

    if (!elemento || !resultado) {
      setErro("Não foi possível localizar o relatório para exportação.");
      return;
    }

    setGerandoPdf(true);

    const campoData = elemento.querySelector("#data-emissao");
    const dataAnterior = campoData?.textContent;

    if (campoData) {
      campoData.textContent = new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "medium",
      }).format(new Date());
    }

    try {
      const nomeProfissao = (profissaoSelecionada?.slug || "profissao")
        .replace(/[^a-z0-9-]/gi, "_");

      const opcoes = {
        margin: 10,
        filename: `Comparativo_Tributario_${nomeProfissao}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      };

      await html2pdf().set(opcoes).from(elemento).save();
    } catch (error) {
      console.error("Falha ao gerar PDF:", error);
      setErro("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      if (campoData && dataAnterior) campoData.textContent = dataAnterior;
      setGerandoPdf(false);
    }
  };

  const enviarEmail = () => {
    if (!email.includes("@")) {
      setMensagemEnvio("Por favor, insira um e-mail válido.");
      return;
    }

    // A interface antiga apenas simulava o envio; não existe integração de e-mail
    // no endpoint de simulações. Não informar ao usuário que o e-mail foi enviado.
    setMensagemEnvio(
      "O envio por e-mail ainda não está conectado ao backend. Utilize a opção de baixar o PDF."
    );
  };

  const linhasPF = resultado?.memoriaCalculo?.pf || [];
  const linhasPJ = resultado?.memoriaCalculo?.pj || [];
  const irpfLegal = resultado?.memoriaCalculo?.irpfLegalComplementar;
  const transicao = resultado?.memoriaCalculo?.transicaoTributaria;

  const maiorImposto = resultado
    ? Math.max(Number(resultado.impostoPF || 0), Number(resultado.impostoPJ || 0), 1)
    : 1;

  return (
    <div className="flex min-h-screen flex-col bg-[#EFEFEF] dark:bg-[#0f172a]">
      <Navbar />

      <main className="flex flex-grow flex-col items-center px-4 py-10">
        <div
          className={`mb-8 text-center transition-all duration-[700ms] ease-out delay-[200ms] ${
            isVisible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          }`}
        >
          <h1 className="mb-2 text-3xl font-bold text-[#132436] dark:text-slate-100">
            Descubra onde você paga menos impostos
          </h1>
          <p className="mx-auto max-w-2xl font-medium text-[#777777] dark:text-slate-400">
            Informe seus dados e compare a tributação como Autônomo (PF) e como
            Empresa (PJ), utilizando os parâmetros cadastrados no sistema.
          </p>
        </div>

        <div
          className={`w-full max-w-5xl rounded-3xl border border-[#e5e7eb] bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800 transition-all duration-[700ms] ease-out delay-[400ms] ${
            isVisible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          }`}
        >
          <div className="grid grid-cols-1 items-end gap-6 p-6 md:grid-cols-2 md:p-8">
            <div className="w-full">
              <label
                htmlFor="profissao"
                className="mb-2 block text-sm font-medium text-[#132436] dark:text-slate-100"
              >
                Sua profissão
              </label>
              <select
                id="profissao"
                value={profissaoId}
                onChange={(e) => {
                  setProfissaoId(e.target.value);
                  setResultado(null);
                  setErro("");
                }}
                disabled={carregandoProfissoes || profissoes.length === 0}
                className="w-full cursor-pointer rounded-xl border border-[#d1d5db] bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-[#CD371F] disabled:bg-gray-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-700"
              >
                {carregandoProfissoes && <option value="">Carregando profissões...</option>}
                {!carregandoProfissoes && profissoes.length === 0 && (
                  <option value="">Nenhuma profissão disponível</option>
                )}
                {profissoes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full">
              <div className="relative mb-2 flex items-center gap-1">
                <label htmlFor="renda-mensal" className="text-sm font-medium text-[#132436] dark:text-slate-100">
                  Renda mensal (R$)
                </label>
                <button
                  type="button"
                  aria-label="Informação sobre renda mensal"
                  className="cursor-help text-[#9ca3af] hover:text-[#132436] dark:hover:text-white dark:text-slate-100"
                  onMouseEnter={() => setShowTooltipRenda(true)}
                  onMouseLeave={() => setShowTooltipRenda(false)}
                  onFocus={() => setShowTooltipRenda(true)}
                  onBlur={() => setShowTooltipRenda(false)}
                >
                  <span className="text-sm font-bold">ⓘ</span>
                </button>
                {showTooltipRenda && (
                  <div className="absolute left-full top-[-0.5rem] z-10 ml-2 w-64 rounded-xl border border-[#e5e7eb] bg-[#132436] p-3 text-sm text-white shadow-lg dark:border-slate-600 dark:bg-slate-950">
                    Valor bruto recebido mensalmente pela atividade profissional.
                  </div>
                )}
              </div>
              <input
                id="renda-mensal"
                type="number"
                min="0.01"
                max={LIMITE_RENDA_MENSAL}
                step="0.01"
                value={renda}
                onChange={handleRendaChange}
                placeholder="Ex.: 5000"
                className="w-full rounded-xl border border-[#d1d5db] bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-[#CD371F] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="w-full">
              <div className="relative mb-2 flex items-center gap-1">
                <label htmlFor="custos-mensais" className="text-sm font-medium text-[#132436] dark:text-slate-100">
                  Custos mensais (R$)
                </label>
                <button
                  type="button"
                  aria-label="Informação sobre custos mensais"
                  className="cursor-help text-[#9ca3af] hover:text-[#132436] dark:hover:text-white dark:text-slate-100"
                  onMouseEnter={() => setShowTooltipCustos(true)}
                  onMouseLeave={() => setShowTooltipCustos(false)}
                  onFocus={() => setShowTooltipCustos(true)}
                  onBlur={() => setShowTooltipCustos(false)}
                >
                  <span className="text-sm font-bold">ⓘ</span>
                </button>
                {showTooltipCustos && (
                  <div className="absolute right-full top-[-0.5rem] z-10 mr-2 w-64 rounded-xl border border-[#e5e7eb] bg-[#132436] p-3 text-sm text-white shadow-lg dark:border-slate-600 dark:bg-slate-950">
                    Despesas mensais informadas para a atividade. O cenário
                    complementar considera esses custos como dedutíveis.
                  </div>
                )}
              </div>
              <input
                id="custos-mensais"
                type="number"
                min="0"
                step="0.01"
                value={custos}
                onChange={(e) => setCustos(e.target.value)}
                placeholder="Ex.: 800"
                className="w-full rounded-xl border border-[#d1d5db] bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-[#CD371F] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="w-full">
              <label htmlFor="receita-12m" className="mb-2 block text-sm font-medium text-[#132436] dark:text-slate-100">
                Receita bruta dos últimos 12 meses (R$)
              </label>
              <input
                id="receita-12m"
                type="number"
                min="0.01"
                step="0.01"
                value={receita12m}
                onChange={(e) => setReceita12m(e.target.value)}
                placeholder="Ex.: 120000"
                className="w-full rounded-xl border border-[#d1d5db] bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-[#CD371F] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              <p className="mt-1 text-xs text-[#6b7280] dark:text-slate-400">
                Necessária para identificar a faixa e a alíquota efetiva do Simples Nacional.
              </p>
            </div>

            {utilizaFatorR && (
              <div className="w-full md:col-span-2">
                <label htmlFor="folha-12m" className="mb-2 block text-sm font-medium text-[#132436] dark:text-slate-100">
                  Folha de pagamento dos últimos 12 meses (R$)
                </label>
                <input
                  id="folha-12m"
                  type="number"
                  min="0"
                  step="0.01"
                  value={folha12m}
                  onChange={(e) => setFolha12m(e.target.value)}
                  placeholder="Inclua salários e pró-labore. Ex.: 33600"
                  className="w-full rounded-xl border border-[#d1d5db] bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-[#CD371F] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                <p className="mt-1 text-xs text-[#6b7280] dark:text-slate-400">
                  O backend calculará o Fator R dividindo a folha acumulada pela receita bruta acumulada.
                </p>
              </div>
            )}

            {profissaoSelecionada && (
              <div className="rounded-xl bg-[#f8fafc] p-4 text-sm text-[#475569] dark:bg-slate-900 dark:text-slate-300 md:col-span-2">
                <strong className="text-[#132436] dark:text-slate-100">Regra aplicada:</strong>{" "}
                {utilizaFatorR
                  ? "Esta profissão utiliza Fator R. O enquadramento será calculado pelo backend."
                  : `Esta profissão não utiliza Fator R. O anexo principal cadastrado é ${profissaoSelecionada.anexoPrincipal || "definido pelos parâmetros do sistema"}.`}
              </div>
            )}
          </div>

          <div className="px-6 pb-8 md:px-8">
            <button
              onClick={calcularComparativo}
              disabled={calculando || carregandoProfissoes || !profissaoId}
              className="w-full cursor-pointer rounded-xl bg-[#CD371F] py-4 text-lg font-bold text-white shadow-md transition-all duration-[400ms] ease-out hover:scale-[1.01] hover:bg-[#a62b18] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {calculando ? "Calculando..." : "Analisar vantagem tributária"}
            </button>
            {erro && (
              <p role="alert" className="mt-4 text-center text-sm font-medium text-[#CD371F]">
                {erro}
              </p>
            )}
          </div>

          {resultado && (
            <div className="rounded-b-3xl border-t border-[#e5e7eb] bg-[#f9fafb] dark:border-slate-700 dark:bg-slate-900">
              <div id="resultado-comparativo" className="bg-white p-6 text-[#1f2937] md:p-8">
                <header className="mb-8 border-b-2 border-[#132436] pb-5 text-center">
                  <p className="font-bold">NAF — Núcleo de Apoio Contábil e Fiscal</p>
                  <p>Universidade Christus</p>
                  <h2 className="mt-4 text-xl font-bold">
                    Comparativo de Tributação — Pessoa Física e Pessoa Jurídica
                  </h2>
                  <p className="mt-2 text-sm text-[#4b5563]">
                    Profissão: {resultado.tipoProfissao || profissaoSelecionada?.nome}
                  </p>
                  <p className="text-sm text-[#4b5563]">
                    Ano-calendário: {resultado.ano || ANO_TRIBUTARIO}
                  </p>
                  <p className="mt-2 text-sm text-[#4b5563]">
                    Emitido em: <span id="data-emissao">Será preenchido ao gerar o PDF</span>
                  </p>
                </header>

                <section
                  className="mb-8 rounded-2xl border-2 p-6 text-center shadow-sm"
                  style={{
                    borderColor: siglaVencedora === "PJ" ? "#22c55e" : siglaVencedora === "PF" ? "#3b82f6" : "#d1d5db",
                    backgroundColor: siglaVencedora === "PJ" ? "#f0fdf4" : siglaVencedora === "PF" ? "#eff6ff" : "#f9fafb",
                  }}
                >
                  <h3 className="mb-1 text-xl font-bold text-[#1f2937]">
                    Resultado do comparativo:
                  </h3>
                  <p className="mb-2 text-3xl font-extrabold text-[#132436]">
                    {resultado.melhorOpcao}
                  </p>
                  <p className="font-medium text-[#374151]">
                    Diferença estimada de renda líquida:{" "}
                    <strong>{formatarMoeda(resultado.economiaMensal)}</strong> por mês.
                  </p>
                </section>

                <section className="mb-8 rounded-2xl border border-[#e5e7eb] p-5">
                  <h3 className="mb-4 text-center font-bold text-[#132436]">
                    Enquadramento tributário
                  </h3>
                  <div className="grid grid-cols-1 gap-4 text-center sm:grid-cols-3">
                    <div className="rounded-xl bg-[#f8fafc] p-4">
                      <p className="text-sm text-[#64748b]">Fator R</p>
                      <p className="mt-1 text-xl font-bold text-[#132436]">
                        {resultado.fatorR == null ? "Não se aplica" : formatarPercentual(resultado.fatorR)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#f8fafc] p-4">
                      <p className="text-sm text-[#64748b]">Anexo aplicado</p>
                      <p className="mt-1 text-xl font-bold text-[#132436]">
                        {resultado.anexoAplicado || "—"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#f8fafc] p-4">
                      <p className="text-sm text-[#64748b]">Alíquota efetiva PJ</p>
                      <p className="mt-1 text-xl font-bold text-[#132436]">
                        {formatarPercentual(resultado.aliquotaEfetiva)}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="my-8">
                  <h3 className="mb-4 text-center font-bold text-[#132436]">
                    Comparação dos impostos mensais
                  </h3>

                  {[
                    { nome: "Pessoa Física (PF)", valor: Number(resultado.impostoPF || 0), cor: "#3b82f6" },
                    { nome: "Pessoa Jurídica (PJ)", valor: Number(resultado.impostoPJ || 0), cor: "#16a34a" },
                  ].map((item) => (
                    <div key={item.nome} className="mb-4">
                      <div className="mb-1 flex justify-between gap-3 text-sm">
                        <span className="font-semibold">{item.nome}</span>
                        <span>{formatarMoeda(item.valor)}</span>
                      </div>
                      <div className="h-6 w-full rounded bg-[#e5e7eb]">
                        <div
                          style={{
                            width: `${Math.max(0, (item.valor / maiorImposto) * 100)}%`,
                            height: "100%",
                            backgroundColor: item.cor,
                            borderRadius: "4px",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </section>

                <section className="my-8">
                  <h3 className="mb-4 text-center font-bold text-[#132436]">
                    Memória de cálculo retornada pelo backend
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="bg-[#f3f4f6]">
                          <th className="border border-[#d1d5db] p-2">Regime</th>
                          <th className="border border-[#d1d5db] p-2">Tributo</th>
                          <th className="border border-[#d1d5db] p-2">Base de cálculo</th>
                          <th className="border border-[#d1d5db] p-2">Alíquota</th>
                          <th className="border border-[#d1d5db] p-2">Valor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {linhasPF.map((linha, index) => (
                          <tr key={`pf-${index}`}>
                            <td className="border border-[#d1d5db] p-2">PF</td>
                            <td className="border border-[#d1d5db] p-2">{linha.tributo}</td>
                            <td className="border border-[#d1d5db] p-2">{formatarMoeda(linha.baseCalculo)}</td>
                            <td className="border border-[#d1d5db] p-2">{formatarPercentual(linha.aliquota)}</td>
                            <td className="border border-[#d1d5db] p-2">{formatarMoeda(linha.valor)}</td>
                          </tr>
                        ))}
                        {linhasPJ.map((linha, index) => (
                          <tr key={`pj-${index}`}>
                            <td className="border border-[#d1d5db] p-2">PJ</td>
                            <td className="border border-[#d1d5db] p-2">
                              {linha.tributo}
                              {linha.anexo ? ` — Anexo ${linha.anexo}` : ""}
                            </td>
                            <td className="border border-[#d1d5db] p-2">{formatarMoeda(linha.baseCalculo)}</td>
                            <td className="border border-[#d1d5db] p-2">{formatarPercentual(linha.aliquota)}</td>
                            <td className="border border-[#d1d5db] p-2">{formatarMoeda(linha.valor)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div className="rounded-xl border-2 border-[#e5e7eb] p-5">
                    <h3 className="mb-4 border-b border-[#e5e7eb] pb-2 text-xl font-bold text-[#132436]">
                      Pessoa Física (PF)
                    </h3>
                    <div className="space-y-3 text-sm text-[#374151]">
                      <div className="flex justify-between gap-3">
                        <span>Impostos totais:</span>
                        <strong>{formatarMoeda(resultado.impostoPF)}</strong>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span>Renda líquida:</span>
                        <strong>{formatarMoeda(resultado.rendaLiquidaPF)}</strong>
                      </div>
                      {irpfLegal && (
                        <div className="border-t border-[#e5e7eb] pt-3">
                          <p className="mb-2 font-semibold">Cenário legal complementar do IRPF</p>
                          <div className="flex justify-between gap-3">
                            <span>Imposto original:</span>
                            <strong>{formatarMoeda(irpfLegal.impostoOriginal)}</strong>
                          </div>
                          <div className="flex justify-between gap-3">
                            <span>Redutor:</span>
                            <strong>{formatarMoeda(irpfLegal.redutor)}</strong>
                          </div>
                          <div className="flex justify-between gap-3">
                            <span>IRPF após redutor:</span>
                            <strong>{formatarMoeda(irpfLegal.valor)}</strong>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border-2 border-[#e5e7eb] p-5">
                    <h3 className="mb-4 border-b border-[#e5e7eb] pb-2 text-xl font-bold text-[#132436]">
                      Pessoa Jurídica (PJ)
                    </h3>
                    <div className="space-y-3 text-sm text-[#374151]">
                      <div className="flex justify-between gap-3">
                        <span>Simples Nacional:</span>
                        <strong>{formatarMoeda(resultado.simplesNacional)}</strong>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span>Anexo aplicado:</span>
                        <strong>{resultado.anexoAplicado || "—"}</strong>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span>Alíquota efetiva:</span>
                        <strong>{formatarPercentual(resultado.aliquotaEfetiva)}</strong>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span>Impostos totais:</span>
                        <strong>{formatarMoeda(resultado.impostoPJ)}</strong>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span>Renda líquida:</span>
                        <strong>{formatarMoeda(resultado.rendaLiquidaPJ)}</strong>
                      </div>
                    </div>
                  </div>
                </section>

                {transicao && (
                  <section className="mt-6 rounded-xl border border-[#e5e7eb] p-5">
                    <h3 className="mb-2 font-bold text-[#132436]">
                      Transição CBS e IBS — informação complementar
                    </h3>
                    <p className="mb-3 text-xs leading-relaxed text-[#64748b]">
                      {transicao.observacao}
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-lg bg-[#f8fafc] p-3 text-sm">
                        <strong>CBS:</strong>{" "}
                        {formatarPercentual(transicao.cbs?.aliquota)} —{" "}
                        {formatarMoeda(transicao.cbs?.valorIlustrativo)}
                      </div>
                      <div className="rounded-lg bg-[#f8fafc] p-3 text-sm">
                        <strong>IBS:</strong>{" "}
                        {formatarPercentual(transicao.ibs?.aliquota)} —{" "}
                        {formatarMoeda(transicao.ibs?.valorIlustrativo)}
                      </div>
                    </div>
                  </section>
                )}

                <p className="mt-8 border-t border-[#e5e7eb] pt-4 text-xs leading-relaxed text-[#4b5563]">
                  Os valores apresentados são estimativas baseadas nos parâmetros
                  tributários cadastrados no sistema. O resultado tem finalidade
                  acadêmica e informativa e não substitui uma análise contábil ou
                  tributária individualizada. Consulte um profissional habilitado
                  antes de tomar decisões fiscais.
                </p>
              </div>

              <div className="flex flex-col gap-4 border-t border-[#e5e7eb] px-6 pb-8 pt-4 md:px-8">
                <button
                  onClick={gerarPDF}
                  disabled={gerandoPdf}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#132436] py-3 font-bold text-white shadow-md transition-all duration-[400ms] hover:-translate-y-1 hover:bg-[#0c1825] disabled:cursor-wait disabled:opacity-70"
                >
                  {gerandoPdf ? "Processando PDF..." : "Baixar relatório em PDF"}
                </button>

                <div className="mt-2 text-center">
                  <button
                    onClick={() => setMostrarEmail(!mostrarEmail)}
                    className="cursor-pointer border-none bg-transparent text-sm font-bold text-[#6b7280] underline transition-colors hover:text-[#132436]"
                  >
                    Deseja receber informações sobre o envio por e-mail?
                  </button>
                </div>

                {mostrarEmail && (
                  <div className="mt-2 space-y-3 rounded-xl border border-[#d1d5db] bg-white p-4 shadow-sm">
                    <label htmlFor="email-relatorio" className="block text-sm font-medium text-[#132436]">
                      E-mail
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        id="email-relatorio"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="contato@exemplo.com"
                        className="flex-grow rounded-xl border border-[#d1d5db] px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-[#132436]"
                      />
                      <button
                        onClick={enviarEmail}
                        className="cursor-pointer rounded-xl bg-[#CD371F] px-6 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#a62b18]"
                      >
                        Verificar disponibilidade
                      </button>
                    </div>
                    {mensagemEnvio && (
                      <p className="text-sm font-bold text-[#6b7280] dark:text-slate-400">{mensagemEnvio}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}