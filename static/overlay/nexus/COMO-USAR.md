# Overlay animado Nexus Souls: como colocar no OBS

Arquivos desta pasta (mantenha todos juntos):
`nexus.html` (abre o overlay), `nexus.css`, `nexus.js`, `moldura.png` (a arte com o buraco do jogo e da câmera transparentes) e `brilho.png` (usado pelo reflexo de luz).

## O que fica mexendo
- Fumaça roxa subindo do chão, de trás do personagem e das torres
- Faíscas/brasas flutuando
- Energia correndo pelas bordas do jogo e da câmera, e a borda pulsando
- Olho do personagem brilhando (com um "flash" forte de vez em quando)
- Lua pulsando
- Relâmpagos no céu a cada 7–16 s
- Reflexo de luz passando pelo logo, pelas bordas e pelos ícones a cada 6–10 s
- A arte inteira "respirando" (brilho sobe e desce devagar)

O jogo e a câmera ficam sempre limpos: nenhum efeito passa por cima deles.

## Passo a passo no OBS (tela 1920x1080)
1. **Configurações → Vídeo**: resolução base **1920x1080**.
2. Na cena, monte as fontes **nesta ordem** (a de cima da lista fica na frente):
   1. **Overlay Nexus** (Navegador): fica em **cima de tudo**
   2. **Webcam** (Dispositivo de captura de vídeo)
   3. **Jogo** (Captura de jogo / Captura de janela)
3. **Overlay Nexus**: Fontes → **+** → **Navegador**
   - Marque **Arquivo local** e escolha `nexus.html`
   - Largura **1920**, Altura **1080**
   - Marque **"Atualizar navegador quando a cena se tornar ativa"**
   - Pode deixar o "CSS personalizado" padrão do OBS (ele já deixa o fundo transparente)
   - **Não** marque "Desligar fonte quando não estiver visível" se quiser trocar de cena sem reiniciar a fumaça
4. **Jogo**: clique com o direito → **Transformar → Editar transformação** e coloque:
   - Posição **339 , 137**, Tamanho da caixa delimitadora **1455 x 806**, Tipo de caixa: **Escalar para preencher** (ou "Esticar")
5. **Webcam**: Editar transformação:
   - Posição **29 , 709**, Tamanho da caixa delimitadora **437 x 240**, Tipo: **Escalar para preencher** (corta as sobras)
   - Se a câmera vazar para fora da moldura, use **Filtros → Recortar/Preencher** ou segure **Alt** e arraste a borda.

## Personalizar (opções na URL)
Para usar opções, **desmarque "Arquivo local"** e cole no campo URL o caminho com as opções. Exemplo no Windows:

```
file:///C:/Overlays/nexus/nexus.html?seguidor=Kadu&inscrito=LunaGamer&doacao=Pedro+R$10
```

| Opção | Exemplo | O que faz |
|---|---|---|
| `seguidor`, `inscrito`, `doacao` | `seguidor=Kadu` | Escreve o nome nos campos de baixo (no lugar do "-") |
| `fumaca` | `fumaca=1.5` | Mais fumaça (0 desliga; padrão 1) |
| `faiscas` | `faiscas=2` | Mais faíscas (0 desliga) |
| `raios=0` | | Desliga os relâmpagos |
| `brilho=0` | | Desliga o reflexo de luz |
| `fps=30` | | Deixa mais leve para PC fraco (padrão 60) |
| `qualidade=alta` | | Fumaça em resolução total (mais pesado; normalmente não precisa) |
| `preview=1` | | Fundo xadrez para testar no navegador (não use no OBS) |

Use `&` para juntar opções: `nexus.html?fumaca=1.5&fps=30`

## Se estiver pesado
- Use `?fps=30`
- No OBS: **Configurações → Avançado → "Ativar aceleração de hardware para fontes de navegador"** deve ficar **ligado**
- Baixe `fumaca` para `0.6`

## Atualizar seguidor/doação sozinho (automático)
Os campos de baixo hoje mudam pela URL. Para atualizar sozinho a cada novo seguidor ou doação, dá para ligar
com o StreamElements ou o Streamlabs (eles dão um link de widget "último seguidor" que pode ser colocado
por cima de cada campo, ou o código pode ser adaptado para ler deles).

---

# Telas cheias: Começando, Pausa e Encerrando

Mesma arte e mesmos efeitos (fumaça, faíscas, relâmpagos, bordas de energia), com o conteúdo dentro do quadro grande.
O quadro da câmera vira uma caixinha de recados que vão trocando.

| Arquivo | Tela |
|---|---|
| `comecando.html` | "Começando em breve" + contagem regressiva (padrão 5 min) |
| `pausa.html` | "Já volto" (contagem só aparece se você passar `?min=`) |
| `encerrando.html` | "Valeu por assistir" + créditos rolando (opcional) |

## No OBS
Crie **uma cena para cada tela**, com só uma fonte: **Navegador** → Arquivo local → o `.html`, **1920 x 1080**.
Marque **"Atualizar navegador quando a cena se tornar ativa"**: assim a contagem recomeça e as animações de entrada tocam toda vez que você troca para a cena.

## Opções (na URL, igual ao overlay)
| Opção | Exemplo | O que faz |
|---|---|---|
| `min` / `seg` | `comecando.html?min=10` | Tempo da contagem |
| `fim` | `fim=BORA!` | Texto quando a contagem zera |
| `titulo`, `frase`, `kicker` | `titulo=Live+especial` | Troca os textos |
| `recado` (pode repetir) | `recado=Pega+o+lanche&recado=Chama+a+galera` | Recados da caixinha da câmera |
| `insta` `twitch` `yt` `tiktok` `x` `discord` | `insta=@nxv` | Redes, também giram na caixinha |
| `agradece` | `encerrando.html?agradece=Kadu,Luna,Pedro` | Créditos rolando com os nomes |
| `seguidor`, `inscrito`, `doacao`, `fumaca`, `fps`, `raios`, `brilho` | | Iguais aos do overlay |
