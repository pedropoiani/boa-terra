# Boa Terra 3D · manutenção

Execute npm start na raiz com Python 3 e npm disponíveis. Abra http://127.0.0.1:8040/ no navegador. Use npm test com Node.js 20 ou superior. Não há etapa de compilação nem dependências para instalar. No GitHub Pages, publique a raiz da main. Mantenha os caminhos relativos para funcionar em /boa-terra/.

## Onde alterar

- index.html contém a estrutura da tela. styles/game.css controla o layout e src/ui.js liga botões às ações.
- src/main.js conecta o estado, a interface e a cena.
- src/farm.js define as ações que alteram a fazenda. Não depende do navegador. Teste novas regras em tests/farm.test.js.
- src/catalog.js reúne os preços e os cultivos. Para uma nova cultura, acrescente uma entrada no final, inicialize a quantidade no estoque de partidas novas e antigas em src/storage.js e acrescente o modelo em src/view/scene.js.
- src/view separa cenário, animais e controles. A cena usa Three.js 0.160.0, distribuído em vendor/three.js com licença MIT. Para atualizar, copie build/three.module.min.js e LICENSE do mesmo pacote e confira a câmera e os modelos.
- src/storage.js mantém a chave boaTerraV1 no armazenamento local do navegador. Preserve a ordem dos itens ou faça uma migração explícita. Trocar de domínio ou navegador não transfere partidas.

## Verificação no celular

Plante e venda trigo, gire a câmera e teste a pinça sem plantar. Recarregue e confira o saldo. Abra Fazenda, alimente as criações e avance um dia.
