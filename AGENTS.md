# Regras do Projeto / Diretrizes para o Agente de Codificação

## 1. Estabilidade e Integridade do Sistema (Crítico)
- **Não altere o código sem uma solicitação explícita do usuário.**
- Antes de realizar qualquer modificação solicitada, faça uma análise minuciosa de impacto em todo o sistema.
- **Se a mudança solicitada interferir com outras funcionalidades**, causar quebra de lógica, impacto negativo em outros campos/botões/telas, de modo a gerar falhas, **ela NÃO deve ser implementada diretamente.**
- Em vez de aplicar a alteração perigosa, explique detalhadamente ao usuário qual parte do sistema seria afetada ou danificada.
- Apresente uma solução alternativa segura que atenda à solicitação do usuário, garantindo a integridade total de todo o ecossistema já construído.

## 2. Regras de Negócio e Cálculos Financeiros
- **Valor Total Vendido (Faturamento Líquido)**: É o valor bruto vendido pelo Mercado Livre menos as despesas de taxas, comissões, impostos do marketplace e frete do Mercado Livre.
- **Lucro Bruto Operacional (Total Bruto)**: É o Valor Total Vendido menos o custo de aquisição dos produtos (COGS / Custo dos Produtos Vendidos).
- **Lucro Líquido Real (Valor Real)**: É o montante final restante após deduzir todas as despesas adicionais (Simples Nacional, despesas gerenciais diretas) do Lucro Bruto Operacional.
- **Regra da Venda #0073**: A lógica de deduções e tratamento para o Mercado Livre estende-se a todas as vendas históricas e futuras no sistema.
