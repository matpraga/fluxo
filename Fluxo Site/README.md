# Fluxo: mapa de alagamentos em Belém

Versão web do app **Fluxo**. As pessoas veem e relatam alagamentos e outras ocorrências em um mapa. Trabalho escolar. As ocorrências marcadas como "Exemplo" são fictícias.

## O que o site faz

- **Ocorrências:** mapa real (OpenStreetMap, via Leaflet), busca por local ou tipo, filtros, confirmação de ocorrências e apagar o próprio relato.
- **Alertas:** risco geral de alagamento e lista de alertas ativos, calculados a partir das confirmações.
- **Relatar:** o usuário escolhe o tipo, marca o local no mapa (ou usa a localização do aparelho) e publica. O formulário valida os campos.
- **Baixar app:** página com os botões das lojas (ainda desativados, "em breve") e prévias das telas do app.

Os relatos ficam salvos no navegador (`localStorage`).

## Estrutura

```
index.html   estrutura (HTML5 semântico)
style.css    estilos, layout e responsividade
script.js    mapa, filtros, busca, alertas, formulário
assets/      logo e telas do app
```

## Como abrir

Dê dois cliques em `index.html`. Precisa de internet, por causa do mapa e das fontes.

## Colocar os links das lojas

Em `index.html`, na seção "Baixar app", troque os dois `<button class="loja" disabled>` por links, por exemplo:

```html
<a class="loja" href="LINK-DA-LOJA">Google Play</a>
```

## Publicar (GitHub Pages)

1. Crie um repositório **público** no GitHub, por exemplo `fluxo-site`.
2. Na pasta do projeto:
   ```
   git init
   git add .
   git commit -m "feat: versão inicial do site"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/fluxo-site.git
   git push -u origin main
   ```
3. No GitHub: **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`.
4. O site fica em `https://SEU-USUARIO.github.io/fluxo-site/`. Teste o link antes de enviar.

Faça commits pequenos, com mensagens claras (`feat: busca`, `style: layout mobile`, `fix: validação do formulário`).

## Critérios e onde ver

| Critério | Onde ver |
|---|---|
| HTML5 semântico | `header`, `nav`, `main`, `section`, `figure`, `footer`, `h1` único e `h2`/`h3` em ordem, `label` em todos os campos |
| CSS3 e responsividade | variáveis em `:root`, Grid e Flexbox, painel ao lado do mapa no computador e abaixo dele no celular |
| JavaScript | busca, filtros, abas, confirmação, validação do formulário, geolocalização, cálculo de risco |
| Git e publicação | seção acima |
| Domínio técnico | perguntas abaixo |

## Para a arguição

- **O que é `render()`?** Redesenha mapa, lista, resumo, detalhe e alertas a partir do array `ocorrencias`. Toda mudança altera o array e chama `render()`.
- **Como o risco é calculado?** `calcularRisco()` soma os `pontos()` de cada alagamento: confirmações vezes um peso (1 até 1 h, 0,5 até 3 h, 0,2 depois). Acima de 15 é risco alto, acima de 6 é médio.
- **Como o mapa funciona?** A biblioteca Leaflet desenha o mapa com as imagens do OpenStreetMap. Cada ocorrência vira um marcador na camada `camada`, que é limpa e redesenhada a cada `render()`.
- **Como o local do relato é escolhido?** Na aba Relatar, o clique no mapa chama `marcarPonto()`. O botão de localização usa `navigator.geolocation`.
- **Por que `textContent` e não `innerHTML`?** O detalhe do relato é digitado pelo usuário. Com `innerHTML`, alguém poderia injetar HTML ou script.
- **Para que serve o `localStorage`?** Guarda os relatos no navegador para não sumirem ao recarregar. Ficam só no aparelho de quem usa.
- **Os dados são reais?** Não. Os exemplos são fictícios e as posições são aproximadas.
- **E se o mapa não carregar?** O código verifica se `L` existe e mostra um aviso, e o resto do site continua funcionando.
