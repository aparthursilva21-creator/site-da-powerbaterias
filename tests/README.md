# Validação

`npm test` gera a saída estática e verifica páginas, âncoras, referências de arquivos, SEO, links de atendimento, filtros, dados de compatibilidade e mensagens do Power SOS. Para ver cada asserção individual em ambientes que só exibem o resultado por arquivo, execute `node --test --test-isolation=none tests/*.test.mjs` depois do build.

## Playwright

Inicie `npm run dev`. Com Python 3.10+ e Playwright instalados, execute o teste apontando para a URL informada pelo servidor.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py http://localhost:3000/
```

Use `CHROMIUM_EXECUTABLE` se preferir informar o caminho de um Chromium já instalado. Para testar o build sem iniciar um servidor, execute `npm run build` seguido de `python tests/browser_smoke.py --offline`. Nesse modo, o Playwright entrega ao Chromium os arquivos de `dist/` sob uma origem HTTPS de teste com o subdiretório do GitHub Pages e bloqueia requisições externas. Defina `POWER_SCREENSHOTS` com uma pasta gravável para capturar a página inicial em desktop, tablet e celular. As interações de teste interceptam o WhatsApp e o mapa. O teste inclui larguras de 320 a 2560 px, navegação mobile por teclado, filtros, detalhes de bateria, consulta do Garage, visualização ou alternativa estática, SOS e mapa sob demanda.

Com o filme desativado em `site.heroVideo`, a suíte valida o Gate 1 em 1920 × 1080, 1440 × 900, 1366 × 768, 768 × 1024, 390 × 844 e 360 × 800. Ela confere a imagem responsiva e decodificada, os CTAs em HTML, navegação por toque e teclado, ausência de recortes no conteúdo e ausência de pedidos de vídeo ou GLB no hero. Com `POWER_SCREENSHOTS`, a suíte grava uma captura de cada tamanho.

Com fontes em `site.heroVideo`, a cobertura decodifica o filme no Chromium e verifica reprodução sem áudio, pausa e retomada fora da tela, pausa pelo teclado, reinício, loop e acesso aos botões comerciais. A simulação mobile usa toque, viewport de 390 px e CPU quatro vezes mais lenta. O teste também verifica a troca de formato e o fallback para poster. O modo offline suporta requisições de vídeo por intervalo de bytes.

## axe-core e Lighthouse

Para executar axe-core junto com o teste de navegador, extraia `package/axe.min.js` de `npm pack axe-core@4.11.1` em uma pasta externa ao site e forneça o caminho absoluto em `AXE_JS`.

```sh
AXE_JS=/caminho/axe.min.js python tests/browser_smoke.py http://localhost:3000/
```

Com uma instalação do Chrome compatível com Lighthouse, execute a auditoria abaixo usando a URL do build servido. Repita nos principais fluxos e, após a publicação, no endereço HTTPS definitivo.

```sh
npx --yes lighthouse@13.6.0 http://localhost:3000/ --chrome-flags="--headless" --output=html --output-path=./lighthouse-home.html
```

Resultados automatizados de acessibilidade devem ser acompanhados por navegação manual por teclado, inspeção de estados, zoom e teste com leitor de tela. O Lighthouse mede desempenho de laboratório. O INP real deve ser avaliado com dados de campo quando disponíveis.

## Gate 1 · Validação da prévia BMW

- `npm test` gerou 37 páginas. A execução individual do Node aprovou os 15 testes.
- O Chromium e o Playwright capturaram a home nos seis viewports indicados acima. A imagem foi decodificada nos dois enquadramentos. Os CTAs funcionaram por teclado com foco visível e por toque em emulação mobile. O hero ficou sem requisições de vídeo ou GLB.
- A regressão verificou 15 rotas em nove larguras, incluindo Garage, catálogo e SOS. O axe-core 4.11.1 não detectou violações nas regras WCAG executadas nas 15 rotas.

## Histórico · Validação do filme anterior

- Build de 37 páginas e 15 testes Node aprovados, incluindo rotas e arquivos locais.
- Chromium 156 e Playwright verificaram 15 rotas em nove larguras, de 320 a 2560 px. A regressão cobriu Power Garage, catálogo, navegação e Power SOS.
- A reprodução dos arquivos finais passou em desktop e na emulação de celular com toque e CPU quatro vezes mais lenta. Foram verificados autoplay silencioso, loop, pausa no quadro, retomada, reinício, economia de dados, movimento reduzido e troca para MP4 ou poster quando a mídia falha. Os links comerciais mantiveram o acesso durante o filme.
- A reprodução normal terminou sem exceções da página, erros do console ou falhas inesperadas de assets. O servidor local respondeu a requisições de vídeo completas e por faixa, com os códigos 206 e 416 onde aplicável.
- axe-core 4.11.1 executou as regras WCAG em 15 rotas sem violações detectadas. Safari, outros motores, aparelhos físicos e leitor de tela ficam fora desta execução.
- FFmpeg decodificou os formatos VP9 e H.264 completos. O FFprobe confirmou 14 segundos, 896 × 504 px, 24 quadros por segundo e ausência de áudio. O primeiro e último quadro do MP4 são idênticos.

Lighthouse 13.6.0 mediu a home com Chromium e o build servido localmente.

| Perfil | Desempenho | Acessibilidade | Boas práticas | SEO | LCP | CLS | TBT |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Celular | 98 | 100 | 100 | 100 | 2,35 s | 0 | 51 ms |
| Desktop | 100 | 100 | 100 | 100 | 0,73 s | 0,0014 | 0 ms |

## Referência anterior à atualização cinematográfica

- **PASSOU · Node.js 24** · 15 testes. Saída estática de 37 páginas com metadados, rotas e referências locais válidas.
- **PASSOU · Chromium 156, Playwright 1.62** · 15 rotas principais em nove larguras. Navegação desktop e mobile, teclado, conteúdo sem JavaScript, pesquisa, filtros, rota de produto, quatro estados de compatibilidade, visualizador GLB e câmera, falha do GLB, bateria educativa, movimento reduzido, geolocalização concedida e negada, mensagem de WhatsApp interceptada e mapa sob demanda. Nenhuma exceção JavaScript ou falha HTTP interna inesperada na execução.
- **PASSOU · axe-core 4.11.1** · A análise automatizada das 15 rotas principais em viewport de 1440 px não detectou violações nas regras WCAG executadas.
- **Lighthouse 13.6.0 · Chromium, build em loopback** · Página inicial mobile com notas 95 em desempenho e 100 em acessibilidade, boas práticas e SEO. LCP de 2,49 s, CLS de 0 e TBT de 180 ms. No desktop, as quatro notas foram 100, com LCP de 0,73 s, CLS de 0 e TBT de 0 ms. Garage, catálogo, SOS e contato obtiveram 100 em acessibilidade mobile. As medições são de laboratório. O INP de campo ainda precisa de medição.
- **NÃO EXECUTADO** · Safari, Firefox, Edge, inspeção com leitor de tela e hospedagem GitHub Pages publicada. A validação do mapa e do WhatsApp usou respostas interceptadas e não enviou dados a serviços externos.
