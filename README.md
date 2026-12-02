# Autocarros Urbanos de Portalegre

Site (pensado para telemóvel) para usar os autocarros urbanos de Portalegre sem ter de ler a tabela de horários.

- **Agora**: escolhes a paragem onde estás (e, se quiseres, o destino) e vês os próximos autocarros a partir da hora atual, com contagem decrescente.
- **Planear**: escolhes origem, destino, dia e hora, e o site mostra as melhores ligações, **incluindo transbordos** entre linhas.
- **Linhas**: a tabela de horários de cada linha, por sentido e tipo de dia, com o próximo autocarro destacado.

> ⚠️ Os horários e as paragens atuais são **fictícios**, servem só para desenvolver o site.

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

## Onde estão os horários

Tudo está em `src/data/`:

| Ficheiro | O que tem |
| --- | --- |
| `stops.json` | Lista de paragens (`id` + nome) |
| `lines.json` | Linhas, percursos (sentidos) e horários |
| `calendar.json` | Tipos de dia, feriados extra, tempo mínimo de transbordo |

Quando corres `npm run dev`, se algum ficheiro tiver um erro (paragem que não existe, horas fora de ordem…) aparece uma caixa vermelha no topo do site a explicar o problema. O `npm test` também falha nesse caso.

### Paragens (`stops.json`)

```json
{ "id": "rossio", "name": "Rossio" }
```

O `id` é um nome curto, sem espaços nem acentos, usado nos outros ficheiros. O `name` é o que aparece no site. Uma paragem partilhada por várias linhas (onde se faz transbordo) tem de usar **o mesmo `id`** em todas elas.

### Linhas e horários (`lines.json`)

Cada linha tem um ou mais **percursos** (normalmente ida e volta):

```json
{
  "id": "1",
  "name": "Linha 1",
  "description": "Zona Industrial ↔ Hospital",
  "color": "#1f6feb",
  "textColor": "#ffffff",
  "patterns": [
    {
      "id": "1-ida",
      "headsign": "Hospital",
      "stops": [
        { "stop": "zona-industrial", "min": 0 },
        { "stop": "terminal", "min": 8 },
        { "stop": "hospital", "min": 23 }
      ],
      "schedule": {
        "uteis": ["07:00", "07:30", "08:00"],
        "fds": ["09:00", "11:00"]
      }
    }
  ]
}
```

- `headsign`: o destino que aparece no autocarro ("→ Hospital").
- `stops`: as paragens por ordem, com `min` = minutos depois de sair da primeira paragem.
- `schedule`: as horas de partida **da primeira paragem**, para cada tipo de dia (`uteis`, `fds`…). As horas nas outras paragens são calculadas com os `min`.

Se uma viagem não segue os tempos normais (por exemplo, não passa numa paragem ou demora mais), escreve a hora de **cada** paragem, como numa tabela, com `null` onde não passa:

```json
"uteis": ["07:00", ["13:10", null, "13:35"], "14:00"]
```

Viagens depois da meia-noite podem usar `"24:15"`, `"25:00"`, etc.

### Tipos de dia e feriados (`calendar.json`)

- `services`: os tipos de dia que existem e o nome que aparece no site.
- `byWeekday`: que tipo de dia corresponde a cada dia da semana (`mon` = segunda … `sun` = domingo). Se um dia o sábado tiver horário próprio, cria um tipo `sabado` e muda `"sat": "sabado"`.
- `holidayService`: horário usado nos feriados.
- Os **feriados nacionais** (incluindo Sexta-feira Santa, Páscoa e Corpo de Deus) e o **feriado municipal** (`municipalHoliday`, 23 de maio) são calculados automaticamente para qualquer ano.
- `extraHolidays`: feriados ou tolerâncias de ponto pontuais, ex.: `{ "date": "2027-02-09", "name": "Carnaval" }`.
- `extraServiceDays`: forçar um tipo de dia numa data, ex.: `{ "date": "2026-12-24", "service": "fds", "note": "Véspera de Natal" }`.
- `minTransferMinutes`: tempo mínimo para mudar de autocarro no planeador.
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

- Horários e paragens reais
- Mapa com as paragens e "paragem mais próxima de mim" (GPS)
- Paragens favoritas
- Funcionar sem internet (PWA com *service worker*)
- Planear por "chegar até às…"
