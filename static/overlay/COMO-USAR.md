# Overlays NXV para OBS

Todas as telas têm 1920x1080 e fundo transparente (menos as telas cheias).

| Arquivo | Para quê |
|---|---|
| `gameplay.html` | Selo do canal + AO VIVO + relógio, moldura da webcam e barra inferior com mensagens que vão trocando |
| `comecando.html` | "Começando em breve" com contagem regressiva |
| `pausa.html` | "Já volto!" |
| `encerrando.html` | "Valeu por assistir!" |
| `nome.html` | Barra de nome animada (aparece e some sozinha) |

## Colocar no OBS
1. **Fontes → + → Navegador**.
2. Marque **Arquivo local** e escolha o `.html`. Ou cole a URL do site publicado, ex.: `https://SEUSITE/static/overlay/gameplay.html?insta=@seuperfil`
3. Largura **1920**, altura **1080**. Deixe essa fonte **acima** do jogo e da câmera.
4. Na moldura da câmera, posicione a webcam por baixo do retângulo (padrão: 480x270 no canto inferior direito).
5. Dica: marque "Atualizar navegador quando a cena ficar ativa" para as animações de entrada tocarem toda vez.

> Para usar parâmetros (`?nome=...`) com arquivo local, desmarque "Arquivo local" e cole o caminho como URL, ex.:
> `file:///C:/overlays/gameplay.html?nome=Kadu&insta=@kadu`

## Personalizar pela URL (sem mexer no código)
| Parâmetro | Exemplo | Efeito |
|---|---|---|
| `nome` | `nome=Kadu` | Nome do canal / da pessoa |
| `sub` | `sub=Jogando+Minecraft` | Linha de baixo do nome / texto pequeno do topo |
| `titulo` | `titulo=Live+especial` | Título grande das telas cheias |
| `texto` | `texto=Hoje+tem+sorteio` | Frase abaixo do título |
| `insta` `tiktok` `twitch` `yt` `x` `discord` `site` | `insta=@nxv` | Redes (barra inferior e rodapé das telas) |
| `msg` (pode repetir) | `msg=Apoie+no+Pix&msg=Use+o+cupom+NXV` | Mensagens extras na barra inferior |
| `tempo` | `tempo=7` | Segundos entre mensagens |
| `min` / `seg` | `min=10` | Duração da contagem regressiva |
| `fim` | `fim=Bora!` | Texto quando a contagem chega a zero |
| `cam` | `cam=KADU` | Etiqueta da câmera |
| `camw` / `camh` | `camw=560&camh=315` | Tamanho da moldura da câmera |
| `semcam` | `semcam` | Esconde a moldura da câmera |
| `dura` / `repete` | `dura=8&repete=120` | Barra de nome: tempo na tela / repetir a cada N s |
| `preview` | `preview=1` | Fundo xadrez para conferir no navegador (não use no OBS) |
