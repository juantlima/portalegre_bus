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

O site é publicado automaticamente pelo GitHub Actions (`.github/workflows/pages.yml`) sempre que há um push para o `main`: instala, corre os testes, faz o `build` e publica a pasta `dist/`.

É preciso configurar uma vez no GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. (Com "Deploy from a branch" o site fica em branco, porque o GitHub publica o código-fonte em vez do site já compilado.)

## Onde estão os horários

Tudo está em `src/data/`:

| Ficheiro | O que tem |
| --- | --- |
| `stops.json` | Lista de paragens (`id` + nome) |
| `lines.json` | Carreiras, percursos e horários |
| `calendar.json` | Tipos de dia, feriados extra, tempo mínimo de transbordo |

Quando corres `npm run dev`, se algum ficheiro tiver um erro (paragem que não existe, horas fora de ordem…) aparece uma caixa vermelha no topo do site a explicar o problema. O `npm test` também falha nesse caso.

### Paragens (`stops.json`)

```json
{ "id": "rossio", "name": "Rossio" }
```

O `id` é um nome curto, sem espaços nem acentos, usado nos outros ficheiros. O `name` é o que aparece no site. Uma paragem partilhada por várias linhas (onde se faz transbordo) tem de usar **o mesmo `id`** em todas elas.

### Carreiras e horários (`lines.json`)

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

Os horários atuais foram passados à mão do PDF da SMAT "em vigor a partir de 15 de setembro de 2026". Se encontrares uma hora errada, procura essa hora em `lines.json` e corrige-a.

### Notas da transcrição

Decisões tomadas ao passar o PDF para `lines.json`:

- **Carreira 12**: a paragem sem nome entre a Av. de Badajoz e a Zona Industrial foi considerada como **Oficinas Municipais** (é a paragem que aparece no sentido contrário).
- **Carreira 2, dias úteis, viagem das 08:30**: o PDF tem 08:38 no Navio e também na Rua 1.º de Maio. Ficou como está no PDF.
- **Rib. do Baco**: nome abreviado como no PDF.
- **Linha Azul**: o PDF só tem as horas de partida do Hospital, por isso não entra no planeador de viagens.

### Tipos de dia e feriados (`calendar.json`)

- `services`: os tipos de dia que existem e o nome que aparece no site. Atualmente: `uteis`, `sab` (sábados) e `dom` (domingos e feriados). O horário de fim de semana é o mesmo para sábado e domingo (`"sab,dom"`); estão separados só porque o Campus IPP só tem serviço ao sábado.
- `byWeekday`: que tipo de dia corresponde a cada dia da semana (`mon` = segunda … `sun` = domingo).
- `holidayService`: horário usado nos feriados.
- Os **feriados nacionais** (incluindo Sexta-feira Santa, Páscoa e Corpo de Deus) e o **feriado municipal** (`municipalHoliday`, 23 de maio) são calculados automaticamente para qualquer ano.
- `extraHolidays`: feriados ou tolerâncias de ponto pontuais, ex.: `{ "date": "2027-02-09", "name": "Carnaval" }`.
- `extraServiceDays`: forçar um tipo de dia numa data, ex.: `{ "date": "2026-12-24", "service": "fds", "note": "Véspera de Natal" }`.
- `minTransferMinutes`: tempo mínimo para mudar de autocarro no planeador.
- `maxTransferWaitMinutes`: espera máxima num transbordo (180 = 3 horas), para não sugerir esperas de horas ou de uma noite inteira.
- `notice`: aviso que aparece no topo do site (apaga a linha para o esconder).

### Horário escolar / férias

Quando a Câmara muda de horário (época escolar ↔ férias), basta substituir as horas em `lines.json` e publicar de novo. Uma ideia simples é guardar as duas versões (por exemplo `lines-escolar.json` e `lines-ferias.json`) e copiar a que estiver em vigor para `lines.json`.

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
