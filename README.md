# DanielCosta1997.github.io

Site pessoal gamificado do perfil do GitHub de Daniel Costa — publicado via GitHub Pages em https://danielcosta1997.github.io.

## O que é

Um dashboard estático (HTML/CSS/JS puro, sem build) que busca dados reais e ao vivo da API pública do GitHub (`api.github.com/users/DanielCosta1997`) e os converte num sistema de progressão tipo RPG: nível, barra de XP, conquistas desbloqueáveis e stats animados.

## Como funciona o sistema de XP/Nível

```
XP = repositórios_próprios × 15
   + anos_de_conta × 40
   + seguidores × 3
   + linguagens_distintas × 25
   + estrelas_recebidas × 10

Nível = piso(raiz(XP / 20)) + 1
```

A fórmula é exibida na própria página (tooltip no painel de XP), nunca escondida.

## Conquistas

11 conquistas calculadas em runtime a partir dos dados reais da API (Poliglota, Veterano, Colaborador, Construtor, Produtivo, Rede em construção, Referência, Bem documentado, Ativo recentemente, Perfil completo, Nível 10, Nível 20).

## Stack

HTML/CSS/JS puro, sem framework, sem backend — 100% client-side, hospedado como estático no GitHub Pages. Fonte: Google Fonts (Space Grotesk, JetBrains Mono, Inter).

## Limitações conhecidas

A API pública do GitHub tem rate limit de 60 requisições/hora por IP sem autenticação. Se o limite for atingido, a página cai num estado de fallback ("dados indisponíveis no momento") em vez de mostrar zeros.

---

[Criado por Daniel Costa](https://www.linkedin.com/in/danielcostads/)
