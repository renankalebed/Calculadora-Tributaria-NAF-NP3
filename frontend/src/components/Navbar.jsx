import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";

export default function Navbar() {
  const navigate = useNavigate();
  const [menuAberto, setMenuAberto] = useState(false);

  const { theme, toggleTheme, isDark } = useTheme();

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setMenuAberto(false);
    navigate("/");
  };

  const navegar = (rota) => {
    setMenuAberto(false);
    navigate(rota);
  };

  const links = [
    { nome: "Página Inicial", rota: "/Home" },
    { nome: "Cálculo PF", rota: "/calculo-pf" },
    { nome: "Cálculo PJ", rota: "/calculo-pj" },
    { nome: "Comparativo", rota: "/comparativo" },
    { nome: "Histórico", rota: "/historico" },
    { nome: "FAQ", rota: "/faq" },
    { nome: "Sobre", rota: "/Sobre" },
  ];

  const classeLink =
    "px-3 py-2 rounded-lg text-sm font-medium text-naf-light " +
    "hover:bg-naf-red hover:text-white transition-colors duration-300 " +
    "cursor-pointer whitespace-nowrap";

  // Botão de alternância do tema
  const BotaoTema = () => (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex items-center justify-center gap-2 px-3 py-2
        rounded-lg text-sm font-medium text-white
        border border-white/30 hover:bg-white/10
        transition-all duration-300 cursor-pointer"
      aria-label={
        isDark ? "Ativar tema claro" : "Ativar tema escuro"
      }
      title={isDark ? "Ativar tema claro" : "Ativar tema escuro"}
    >
      {isDark ? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2" />
            <path d="M12 20v2" />
            <path d="m4.93 4.93 1.42 1.42" />
            <path d="m17.65 17.65 1.42 1.42" />
            <path d="M2 12h2" />
            <path d="M20 12h2" />
            <path d="m6.35 17.65-1.42 1.42" />
            <path d="m19.07 4.93-1.42 1.42" />
          </svg>
          <span>Claro</span>
        </>
      ) : (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6.5 6.5 0 0 0 8.268 8.268c.344-.215.825-.003.803.401" />
          </svg>
          <span>Escuro</span>
        </>
      )}
    </button>
  );

  return (
    <nav className="w-full bg-naf-blue shadow-lg border-b border-naf-gray/20">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <div
            onClick={() => navigate("/Home")}
            className="flex-shrink-0 text-xl font-bold text-white tracking-wide cursor-pointer hover:text-naf-gray transition-colors duration-300"
            title="Voltar para a Página Inicial"
          >
            Calculadora Tributária
          </div>

          {/* MENU DESKTOP */}
          <div className="hidden md:flex items-center">
            <div className="flex items-center space-x-1">
              {links.map((link) => (
                <button
                  key={link.rota}
                  onClick={() => navegar(link.rota)}
                  className={classeLink}
                >
                  {link.nome}
                </button>
              ))}
            </div>

            <div className="ml-3">
              <BotaoTema />
            </div>

            <button
              onClick={handleLogout}
              className="ml-2 px-4 py-2 bg-transparent border-2
                border-naf-red text-naf-light rounded-lg text-sm font-bold
                hover:bg-naf-red hover:text-white transition-all duration-300
                cursor-pointer whitespace-nowrap"
            >
              Sair
            </button>
          </div>

          {/* BOTÃO MENU MOBILE */}
          <button
            type="button"
            onClick={() => setMenuAberto(!menuAberto)}
            className="md:hidden shrink-0 p-2 rounded-lg text-white
              hover:bg-naf-red transition-colors duration-300 cursor-pointer"
            aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuAberto}
            aria-controls="menu-mobile"
          >
            {menuAberto ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 6h16" />
                <path d="M4 12h16" />
                <path d="M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* MENU MOBILE */}
        {menuAberto && (
          <div
            id="menu-mobile"
            className="md:hidden flex flex-col gap-2 pb-4 pt-2"
          >
            {links.map((link) => (
              <button
                key={link.rota}
                onClick={() => navegar(link.rota)}
                className={`${classeLink} w-full text-left`}
              >
                {link.nome}
              </button>
            ))}

            <div className="flex justify-start py-2">
              <BotaoTema />
            </div>

            <button
              onClick={handleLogout}
              className="w-full px-3 py-2 mt-1 bg-transparent
                border-2 border-naf-red text-naf-light rounded-lg
                text-sm font-bold text-left hover:bg-naf-red
                hover:text-white transition-all duration-300 cursor-pointer"
            >
              Sair
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}