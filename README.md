# Autocarros Urbanos de Portalegre

Site (pensado para telemóvel) para usar os autocarros urbanos de Portalegre sem ter de ler a tabela de horários.

- **Agora**: escolhes a paragem onde estás (e, se quiseres, o destino) e vês os próximos autocarros a partir da hora atual, com contagem decrescente.
- **Planear**: escolhes origem, destino, dia e hora, e o site mostra as melhores ligações, **incluindo transbordos** entre linhas.
- **Carreiras**: a tabela de horários de cada carreira, por sentido e tipo de dia, com o próximo autocarro destacado.

> Horários das carreiras urbanas da SMAT Portalegre, em vigor a partir de 15 de setembro de 2026.

## Como correr

Precisas de [Node.js](https://nodejs.org) 20 ou mais recente.

```bash
npm install
```

```bash
npm run dev
```

Abre o endereço que aparece (ex.: `http://localhost:5173`). Para abrir no telemóvel na mesma rede Wi-Fi: `npm run dev -- --host`.

Outros comandos:

```bash
npm test
```

```bash
npm run build
```

O `build` gera a pasta `dist/`, que é um site estático: pode ser publicado no GitHub Pages, Netlify, Vercel, etc.

### Publicar no GitHub Pages

Em cada push para o `main` ou para o `development`, o GitHub Actions (`.github/workflows/pages.yml`) corre os testes, compila o site e guarda-o na pasta **`docs/`** desse branch, num commit do `github-actions[bot]`.

Para escolher qual versão fica online: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `development` (para testar) ou `main`, pasta `/docs`**. Escolhe sempre a pasta `/docs`: com `/ (root)` o GitHub publica o código-fonte e o site fica em branco.

Como o robô acrescenta um commit depois de cada push, faz `git pull` antes de voltares a trabalhar. Não edites a pasta `docs/` à mão: é sempre substituída.

## Onde estão os horários

Tudo está em `src/data/`:

| Ficheiro | O que tem |
| --- | --- |
| `stops.json` | Lista de paragens (`id` + nome) |
| `horarios/normal.json` | Horário normal: carreiras, percursos e horas |
| `horarios/natal-2026.json` | Horário de Natal (21/12/2026 a 03/01/2027) |
| `calendar.json` | Que horário vale em que datas, tipos de dia, feriados extra, transbordos |

Quando corres `npm run dev`, se algum ficheiro tiver um erro (paragem que não existe, horas fora de ordem…) aparece uma caixa vermelha no topo do site a explicar o problema. O `npm test` também falha nesse caso.

### Paragens (`stops.json`)

```json
{ "id": "rossio", "name": "Rossio" }
```

O `id` é um nome curto, sem espaços nem acentos, usado nos outros ficheiros. O `name` é o que aparece no site. Uma paragem partilhada por várias linhas (onde se faz transbordo) tem de usar **o mesmo `id`** em todas elas.

### Carreiras e horários (`horarios/*.json`)

Cada carreira tem um ou mais **percursos** (ida, volta, ou percursos diferentes em dias diferentes). Cada viagem é escrita **como uma linha da tabela da Câmara**: uma hora por paragem, pela ordem do percurso, com `null` onde a tabela tem "-".

```json
{
  "id": "2",
  "name": "Carreira 2",
  "description": "Atalaião ↔ Campus IPP",
  "color": "#c00000",
  "textColor": "#ffffff",
  "patterns": [
    {
      "id": "2-ida",
      "headsign": "Campus IPP",
      "stops": [
        { "stop": "atalaiao" },
        { "stop": "tarro" },
        { "stop": "liceu" },
        { "stop": "campus-ipp", "skipOn": ["dom"] }
      ],
      "schedule": {
        "uteis": [
          ["07:30", "07:32", null, "07:49"]
        ],
        "sab,dom": [
          ["09:00", "09:02", null, "09:16"]
        ]
      }
    }
  ]
}
```

- `stops`: as paragens pela ordem da tabela. Nas carreiras circulares a mesma paragem pode aparecer mais do que uma vez.
- `schedule`: uma lista de viagens por tipo de dia (`uteis`, `sab`, `dom`). Quando o horário é igual em vários tipos de dia, separa-os por vírgula: `"sab,dom"`.
- `skipOn`: tipos de dia em que o autocarro **não passa** nessa paragem. Por exemplo, o Campus IPP ao fim de semana "só vai nos sábados", por isso tem `"skipOn": ["dom"]`.
- `headsign`: nome do sentido, mostrado no ecrã Carreiras. O destino que aparece em cada viagem ("→ Zona Industrial") é calculado automaticamente: é a última paragem onde essa viagem passa.
- `note`: texto que aparece no site (usado na Linha Azul, que só tem as horas de partida do Hospital).
- Horas depois da meia-noite podem ser escritas como `"24:15"`.

Se uma tabela só der a hora de partida e os minutos até cada paragem forem sempre iguais, também podes usar o formato curto: `"min"` em cada paragem (minutos desde a primeira) e só a hora de partida em cada viagem, ex.: `"uteis": ["07:00", "07:30"]`.

Os horários foram passados à mão dos PDFs da SMAT: `normal.json` do horário "em vigor a partir de 15 de setembro de 2026" e `natal-2026.json` do horário "a partir do dia 21 de dezembro 2026" (até 3 de janeiro de 2027). Se encontrares uma hora errada, procura essa hora no ficheiro do horário e corrige-a.

### Notas da transcrição

Decisões tomadas ao passar os PDFs para os ficheiros:

- **Carreira 12**: a paragem sem nome entre a Av. de Badajoz e a Zona Industrial foi considerada como **Oficinas Municipais** (é a paragem que aparece no sentido contrário).
- **Carreira 2, dias úteis, viagem das 08:30**: o PDF tem 08:38 no Navio e também na Rua 1.º de Maio. Ficou como está no PDF.
- **Rib. do Baco**: nome abreviado como no PDF.
- **Linha Azul**: o PDF só tem as horas de partida do Hospital, por isso não entra no planeador de viagens.
- **Horário de Natal**: o nome do ficheiro PDF diz "21 de setembro", mas o PDF em si diz "A partir do dia 21 de dezembro 2026"; usou-se 21 de dezembro. Comparado com o horário normal, nos dias úteis não há Carreira 4, a Carreira 13 não faz a viagem das 08:10 para a Escola de São Lourenço, e a Carreira 2 tem menos viagens (ida: sem as das 08:15 e 09:00, 16:35 → 16:30, 19:00 → 19:05; volta: sem as das 18:05 e 20:15). Fim de semana, 2A, 12 e Linha Azul iguais.
- **Carreira 2, horário de Natal, viagem das 16:30**: o PDF tem 16:44 nos Assentos e também na Av. de Badajoz. Ficou como está no PDF.
- **24 e 31 de dezembro de 2026 (quintas-feiras)**: o PDF de Natal diz que o horário de fim de semana vale também para "tolerâncias", mas não diz quais. Ficaram como tolerância (horário de domingos e feriados, sem Campus IPP) porque o Governo deu tolerância de ponto nesses dias (Despacho n.º 14950-A/2026), a Câmara de Portalegre costuma acompanhar, e o horário de Natal da SMAT de 2024 indicava 24 e 31 de dezembro como tolerâncias. Não foi encontrado um aviso da Câmara para 2026: se a Câmara decidir outra coisa, apaga ou muda essas linhas em `extraServiceDays`.

### Tipos de dia e feriados (`calendar.json`)

- `timetables`: os horários e as datas em que valem. O que não tem datas é o horário normal; os outros (com `from` e `to`, ambos incluídos) substituem-no nesses dias. Ex.: `{ "id": "natal-2026", "name": "Horário de Natal", "from": "2026-12-21", "to": "2027-01-03" }` usa o ficheiro `horarios/natal-2026.json`.
- `services`: os tipos de dia que existem e o nome que aparece no site. Atualmente: `uteis`, `sab` (sábados) e `dom` (domingos e feriados). O horário de fim de semana é o mesmo para sábado e domingo (`"sab,dom"`); estão separados só porque o Campus IPP só tem serviço ao sábado.
- `byWeekday`: que tipo de dia corresponde a cada dia da semana (`mon` = segunda … `sun` = domingo).
- `holidayService`: horário usado nos feriados.
- Os **feriados nacionais** (incluindo Sexta-feira Santa, Páscoa e Corpo de Deus) e o **feriado municipal** (`municipalHoliday`, 23 de maio) são calculados automaticamente para qualquer ano.
- `extraHolidays`: feriados ou tolerâncias de ponto pontuais, ex.: `{ "date": "2027-02-09", "name": "Carnaval" }`.
- `extraServiceDays`: forçar um tipo de dia numa data, ex.: `{ "date": "2026-12-24", "service": "dom", "note": "Tolerância de ponto" }` (o horário de Natal diz "Fim-de-Semana, feriados e tolerâncias", por isso numa tolerância usa-se `dom`).
- `minTransferMinutes`: tempo mínimo para mudar de autocarro no planeador.
- `maxTransferWaitMinutes`: espera máxima num transbordo (180 = 3 horas), para não sugerir esperas de horas ou de uma noite inteira.
- `notice`: aviso que aparece no topo do site (apaga a linha para o esconder).
- `seasonalThemes`: aparência especial numa época do ano, repetida todos os anos. Agora há o Natal, de 1 de dezembro a 6 de janeiro: `{ "id": "natal", "from": "12-01", "to": "01-06" }` (datas MM-DD). Muda as datas para o encurtar ou alargar, ou apaga a linha para o desligar.

### Horários temporários (férias, Natal, verão…)

Quando a Câmara publica um horário só para um período:

1. Copia `horarios/normal.json` para um ficheiro novo, ex.: `horarios/pascoa-2027.json`, e muda só as viagens diferentes.
2. Acrescenta-o a `timetables` em `calendar.json` com as datas: `{ "id": "pascoa-2027", "name": "Horário da Páscoa", "from": "2027-03-22", "to": "2027-04-02" }`.
   Se tiveres o link do PDF no site da Câmara, junta `"pdf": "https://…"`: aparece um botão "Ver o horário oficial (PDF)" no aviso do topo e no ecrã Carreiras.

O site escolhe sozinho o horário de cada dia: nas viagens para esses dias usa o temporário, e antes e depois o normal. Uns dias antes de começar aparece um aviso no topo. Quando o horário normal muda de vez, substitui `horarios/normal.json`.

## Estrutura do código

```
src/
  data/          horários (JSON)
  lib/           lógica sem interface: calendário, próximos autocarros, planeador
  components/    peças da interface (seletor de paragens, etc.)
  views/         os três ecrãs: Agora, Planear, Linhas
```

O planeador usa o *Connection Scan Algorithm*: procura a chegada mais cedo possível, com o tempo mínimo de transbordo, e entre opções que chegam à mesma hora prefere a que tem menos transbordos e sai mais tarde.

## Próximos passos possíveis

- Mapa com as paragens e "paragem mais próxima de mim" (GPS)
- Paragens favoritas
- Funcionar sem internet (PWA com *service worker*)
- Planear por "chegar até às…"
