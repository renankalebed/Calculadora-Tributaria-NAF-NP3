# Anexo II — Contrato da API REST

## Simulações e histórico

Envie `Authorization: Bearer <token>` nas rotas de simulação.
Use `Content-Type: application/json` no POST.

| Método e rota | Resposta de sucesso |
| --- | --- |
| `POST /api/simulacoes` | `201` com `message` e o objeto `simulacao`, que inclui o ID do registro criado |
| `GET /api/simulacoes` | `200` com a lista das simulações da conta. Para uma conta sem simulações, retorna `[]`. |
| `GET /api/simulacoes/:id` | `200` com o objeto da simulação da conta |
| `DELETE /api/simulacoes/:id` | `204` sem corpo |

Exemplo de entrada para uma profissão que exige Fator R:

```json
{
  "profissaoId": "<id obtido em GET /api/profissoes>",
  "rendaMensal": 6000,
  "custosMensais": 500,
  "receitaBruta12m": 72000,
  "folhaPagamento12m": 24000,
  "ano": 2026
}
```

A renda mensal deve ser maior que zero e de até R$ 15.000,00.
Os custos, quando informados, devem ser iguais ou maiores que zero.
A profissão deve existir. Quando ela exige Fator R, a receita bruta dos últimos
12 meses deve ser positiva e a folha acumulada deve ser não negativa e incluir
o pró-labore.

## Formato das respostas de erro

A resposta HTTP inclui o código de status. O corpo é um objeto JSON
com o campo obrigatório `error`, cujo valor é uma mensagem em texto.

| HTTP | Quando ocorre | Exemplo de corpo |
| --- | --- | --- |
| `400` | Dados inválidos | `{"error":"Profissão não encontrada."}` |
| `401` | Falha de autenticação | `{"error":"Token de acesso não fornecido."}` |
| `404` | Simulação ausente no histórico da conta | `{"error":"Simulação não encontrada."}` |
| `413` | Corpo da requisição acima do limite do servidor | `{"error":"Corpo da requisição muito grande."}` |
| `500` | Falha inesperada no servidor | `{"error":"Erro interno do servidor."}` |

A consulta ou exclusão de uma simulação de outra conta também retorna `404`.
A resposta `500` usa uma mensagem genérica e o servidor registra o detalhe no log.

Veja a [documentação do back-end](README.md) para as demais rotas e o roteiro
de testes no Postman.
