# Boa Terra 3D · 0.5.0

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
- view/controls.ts controla gestos e câmera. view/landscape.ts desenha o cenário. view/scene.ts coordena iluminação, animação e cultivos.

Antes de publicar, confirme em tela estreita que a pinça e o arraste não plantam, venda uma colheita, recarregue e confira o saldo. Confira também os seis GLBs na aba de rede.

## Construção e animação na versão 0.5

O martelo abre a edição. Use o seletor para adicionar uma decoração ou mover uma peça. Toque no terreno, gire em passos de 90° e confirme. O encaixe usa um quarto de unidade. A rotação da câmera continua disponível. Apenas decorações podem ser retiradas. As seis posições de produção são reservadas mesmo antes da compra para que um abrigo futuro não apareça sobre outra peça.

Em app/src/layout.ts, mantenha a ordem dos tipos e ajuste as dimensões ao substituir modelos. A lista layout é salva com a partida. A edição temporária fica em view/build.ts. A animação em view/scene.ts usa os pivôs locais head, tail, wingL, wingR e leg seguido por L ou R e F ou B. Preserve esses nomes ao editar no Blender. As sombras da vegetação e das plantas acompanham o mesmo deslocamento dos vértices usado no material visível.
