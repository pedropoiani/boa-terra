# Boa Terra 3D · 0.15.0

Use Node.js 22.12 ou superior e npm. Execute os comandos na raiz.

- `npm ci` instala as versões do package-lock.json.
- `npm run dev` inicia o Vite com recarga durante a edição.
- `npm run check` confere os tipos em modo estrito. `npm test` executa os testes da fazenda.
- `npm run build` verifica os tipos, testa, compila em dist/ e gera o index.html da raiz com caminhos relativos.
- `npm run preview` serve a compilação localmente.

## Publicação

Edite app/index.html e app/styles/game.css. O index.html da raiz e dist/ são gerados. Para publicar pelo GitHub Pages a partir da raiz da main, versionar os dois junto com o código após cada build, incluindo a remoção dos arquivos antigos de dist/assets. Para outra hospedagem estática, basta servir o conteúdo de dist/. Use HTTP ou HTTPS.

## Modelos

Os seis GLBs em app/models/ são as fontes usadas pelo Vite. Para trocar um no Blender, preserve nome, escala e origem no chão, exporte em glTF binário com recursos embutidos e rode o build. As dimensões e posições na fazenda ficam em app/src/view/models.ts. A galinha usa duas instâncias do mesmo modelo. Para adicionar outro modelo, coloque o GLB na pasta e registre a posição e o comportamento.

O comando opcional npm run models recria os seis originais a partir de scripts/models.mjs e sobrescreve edições locais dos GLBs. Não faz parte da compilação.

## Código

- app/src/main.ts conecta a interface, o estado e a cena.
- types.ts define os dados salvos. storage.ts mantém boaTerraV1 no navegador. Mudanças de domínio ou navegador não transferem partidas.
- catalog.ts define custos, tempos e produtos. Acrescente cultivos no final para preservar índices antigos. Atualize o estoque em storage.ts, o desenho em view/scene.ts e os testes.
- farm.ts implementa as regras sem depender de WebGL ou do DOM. ui.ts liga os comandos aos botões.
- view/controls.ts controla gestos e câmera. view/landscape.ts desenha o cenário, view/lake.ts o lago e view/daylight.ts a luz do dia e da noite. view/scene.ts coordena iluminação, animação e cultivos.

Antes de publicar, confirme em tela estreita que a pinça e o arraste não plantam, venda uma colheita, recarregue e confira o saldo. Confira também os seis GLBs na aba de rede.

## Construção e animação na versão 0.5

O martelo abre a edição (veja o arraste na versão 0.14). O seletor adiciona decorações e também escolhe peças. Gire em passos de 90° e confirme. O encaixe usa um quarto de unidade. A rotação da câmera continua disponível. Apenas decorações podem ser retiradas. As seis posições de produção são reservadas mesmo antes da compra para que um abrigo futuro não apareça sobre outra peça.

Em app/src/layout.ts, mantenha a ordem dos tipos e ajuste as dimensões ao substituir modelos. A lista layout é salva com a partida. A edição temporária fica em view/build.ts. A animação em view/scene.ts usa os pivôs locais head, tail, wingL, wingR e leg seguido por L ou R e F ou B. Preserve esses nomes ao editar no Blender. As sombras da vegetação e das plantas acompanham o mesmo deslocamento dos vértices usado no material visível.

## Economia e progressão na versão 0.6

O mercado vende unidades, lotes ou o estoque inteiro. A loja vende cinco sementes pelo custo de quatro. Os pacotes de cenoura, milho e morango exigem respectivamente os níveis 1, 2 e 3. Sem sementes, o toque compra a unidade como na versão anterior. Trigo continua gratuito.

As partidas antigas recebem 10 XP por colheita registrada, mantendo o nível anterior. As contagens de vendas e alimentação começam na migração. Cada colheita rende 10 XP, cada alimentação 5 XP e cada missão resgatada 15 XP. A cada 50 XP o jogador recebe 10 moedas. As recompensas de missões são únicas e o bônus automático de 30 moedas se repete a cada dez colheitas.

O adaptador local createFarm envia comandos serializáveis para applyCommand em farm.ts. Cada comando inclui farmId, revision e action. O catálogo e economy.ts determinam preços e recompensas. Uma revisão aceita é consumida mesmo quando a ação não rende nada. Comandos antigos ou de outra fazenda são rejeitados. O editor de construções ainda altera o layout local e incrementa a revisão separadamente.

Para o futuro servidor, autentique o jogador, confira o acesso à fazenda e valide o formato do comando. Carregue o estado confiável, aplique o comando e persista com comparação atômica da revisão. Em conflito, devolva o estado atualizado. O ID local não autentica ninguém. Ainda não há servidor, sincronização de abas ou contas online.

## Dia, energia e lago na versão 0.8

Plantar, colher, regar, alimentar, pescar e colher maçãs gastam energia (effort em catalog.ts). Vender, comprar e construir não gastam. O máximo é 20 no nível 1 e cresce 2 por nível até 40. O dia e a energia andam em tempo real desde a versão 0.12. Partidas antigas recebem a energia cheia do seu nível.

A macieira guarda até 3 maçãs e precisa ser colhida. O cardume precisa de 2 dias alimentados para a pesca e espera sem perda quando não é alimentado. Os tamanhos, preços e rendimentos ficam em lakes. O peixe ocupa a posição 5 de extra.

As áreas ocupadas ficam em zones, em app/src/layout.ts, usadas pela construção e pelo cenário. Ao acrescentar um objeto fixo, registre a área ali. O lago reserva desde o início o espaço do tamanho máximo. settle leva peças salvas em áreas ocupadas ao ponto livre mais próximo.

À noite são ligadas só três luzes reais, sem sombra. Os clarões dos lampiões, inclusive os do jogador, são desenhados no chão.

## Proteção das partidas

storage.ts mantém três chaves: boaTerraV1 (partida), boaTerraV1-reserva (cópia renovada a cada dia do jogo e ao abrir) e boaTerraV1-danificada (original ilegível, guardado antes de ser substituído). valid confere cada campo. Ao acrescentar um campo a FarmState, inclua a regra dele ali, aceitando a ausência em partidas antigas. copies.ts salva, exporta e abre cópias em arquivo pelo menu ☰.

## Informações na tela e efeitos na versão 0.9.1

Não há mais cabeçalho. app/src/hud.ts escreve nível, dinheiro, dia e energia sobre a fazenda e dispara os efeitos de ganho, gasto e subida de nível. As animações ficam no fim de app/styles/game.css e são desligadas quando o aparelho pede menos movimento. Os cartões só entram animados ao abrir ou trocar de aba.

As versões seguem abaixo da 1.0 até a decisão de lançá-la. O número aparece em package.json, package-lock.json e app/index.html.

## Clima e fazenda viva na versão 0.10

weather.ts calcula o tempo a partir de farmId e do dia, sem salvar nada: recarregar não muda o resultado e um servidor chega ao mesmo valor. Cada bloco de 5 dias tem uma ou duas chuvas, e o primeiro dia é sempre de sol. Mudar o cálculo muda a previsão das partidas em andamento.

Ao amanhecer com chuva ou tempestade, a lavoura é regada sem gastar energia, e isso conta como a rega do dia.

view/climate.ts desenha chuva, respingos, poças, nuvens e neblina, e devolve o clima do momento, que view/daylight.ts usa na luz. O relâmpago é um clarão único e suave, desligado quando o aparelho pede menos movimento. Os vidros de janela usam windowGlass e os lampiões lampGlass, ambos em view/build.ts.

Os animais sorteiam o que fazer pelos pesos em view/animals.ts, um para tempo seco e outro para chuva. Deitar só abaixa o corpo: as patas continuam no lugar.

## Ficha da planta e relógio na versão 0.10.2

Tocar em uma planta crescendo abre a ficha dela (showCrop em ui.ts). A planta pronta continua sendo colhida no toque e só abre a ficha quando falta energia. O toque considera a altura das plantas (touched em view/scene.ts).

O relógio mostra a hora da fazenda, das 6h às 22h (minutes em economy.ts). Ele anda junto com a luz do dia.

## Trevos na versão 0.11

O trevo é a moeda rara e só se ganha jogando: 1 por missão resgatada, 1 a cada 5 níveis e cerca de 1 a cada 50 colheitas (lucky em economy.ts, sorteio fixo por fazenda e número da colheita). Partidas antigas recebem 1 por missão já resgatada.

Os trevos amadurecem uma planta ou a lavoura inteira, completam o cardume ou enchem a energia, com os preços em rush, em catalog.ts. O comando é rush e nenhum deles vira o dia. Ao mudar preços ou XP, confira que acelerar não rende mais trevos do que custa.

## Tempo real na versão 0.12

Os tempos ficam em catalog.ts. Cada cultivo tem seus segundos em crops: trigo 30 s, cenoura 1 min, milho 2 min e morango 4 min. Um dia dura 6 min (dayLength) e a energia volta 1 ponto a cada 10 s (restTime). Dormir só é possível a partir das 19h (nightfall): pula o resto da noite e enche a energia. Sem dormir, o dia vira sozinho.

A partida guarda horários reais em milissegundos: dawn (último amanhecer), rest (último ponto de energia) e start de cada planta. tick em farm.ts põe tudo em dia, a cada segundo, antes de cada comando e ao abrir o jogo. Por isso tudo continua com o jogo fechado. Se o relógio do aparelho voltar, os horários recuam juntos. Adiantar o relógio adianta a fazenda: um servidor deve passar o próprio horário a applyCommand.

A terra regada, à mão ou pela chuva, adianta 25% do crescimento (waterBoost) do que está plantado e do que for plantado no mesmo dia. A irrigação adianta 25% de cada plantio e soma com a chuva. restore converte os plantios em dias das partidas anteriores, mantendo a fração já crescida.

Nos testes, use tests/clock.js para simular a passagem do tempo.

## Energia e construção na versão 0.14

Ovo, maçã, leite e peixe do celeiro recuperam energia pelo comando eat, com os pontos em snacks, em catalog.ts (cerca de 1 ⚡ a cada 3 moedas do preço de venda). Trigo, que é grátis, fica de fora para a energia não ser infinita. Ao subir de nível, os 2 pontos de espaço ganhos já vêm cheios; encher tudo a cada nível renderia energia sem fim. restIn em economy.ts diz quanto falta para chegar a um valor. Tocar na energia abre a seção dela em Cuidados.

No modo de construção, arrastar uma peça a move e arrastar o chão gira a câmera. Um toque escolhe a peça ou leva a escolhida até o ponto. Ao soltar em lugar ocupado, a peça desliza até o ponto livre mais próximo em até 2 unidades (nearest em layout.ts); se não houver, fica vermelha. Confirmar mantém o modo aberto, e pegar outra peça confirma a anterior quando ela foi movida para um lugar livre.

## Plantar arrastando na versão 0.15

Arrastar uma semente da bandeja Plantar semeia cada terreno vazio por onde o dedo passa (app/src/sowing.ts). Plantas e terrenos à venda são ignorados, e a falta de energia ou de moedas encerra o gesto. O toque na semente e o toque na terra continuam funcionando como antes. update recria os botões da bandeja a cada plantio, por isso o gesto é capturado em #seeds, e não no botão.

## Desempenho na versão 0.10

view/merge.ts junta as peças foscas de cada modelo em uma malha com cor nos vértices. As cores dos materiais do GLB são respeitadas, mas texturas, transparência e rugosidades diferentes não. Ao trocar um modelo por um com texturas, retire-o de compact. Os olhos são reconhecidos pela posição na cabeça.

view/quality.ts mede os quadros e reduz nitidez, sombra e gotas quando o aparelho não acompanha 30 quadros por segundo. Só desce, e recomeça no máximo a cada abertura do jogo.
