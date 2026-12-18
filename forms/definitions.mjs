// The XLSForms of school bike buses, as data. tools/build-forms.mjs writes them to forms/*.xlsx; tests/forms.test.mjs
// checks them. Field names are the contract that the Bici page reads (forms.md in the private hub): never rename one, add new ones.
// Labels are European Portuguese, the language of the maquinistas.
//
// A line runs one way. Its stops are listed in travel order and the school is one of them: the last stop of a line to
// school, the first of a line home. A stop keeps its stop_id in both directions, so the stop where a child gets on in
// the morning is the stop where the child gets off on the way back.

// The fields that tell the page which form it is reading, by name, never by label.
export const CONTRACT = {
  version: '1',
  line: ['line_code', 'route', 'stops/stop_id', 'stops/stop_name', 'stops/point'],
  trip: ['setup/line', 'setup/trip_date', 'setup/status', 'stops/stop_id', 'stops/girls_on', 'stops/boys_on', 'stops/girls_off', 'stops/boys_off'],
};

const contract = { type: 'calculate', name: 'bb_contract', calculation: `'${CONTRACT.version}'` };
const list = (name, entries) => Object.entries(entries).map(([value, label]) => ({ list_name: name, name: value, label }));
const CODE = (what) => ({ constraint: "regex(., '^[A-Za-z0-9-]{2,20}$')", constraint_message: `${what}: só letras, algarismos e hífen, de 2 a 20 caracteres.` });
const counter = (name, label, relevant, more = {}) => ({ type: 'integer', name, label, required: 'yes', appearance: 'counter', default: '0', relevant,
  constraint: '. >= 0 and . <= 60', constraint_message: 'Entre 0 e 60.', ...more });

const DIRECTION = list('direction', { to_school: 'Para a escola (ida)', from_school: 'Da escola para casa (volta)' });
const YES_NO = list('yes_no', { yes: 'Sim', no: 'Não' });

/* ---------- F1: the line, one submission per version ---------- */
const LINE = {
  file: 'F1-line.xlsx',
  settings: { form_title: 'Comboio de bicicletas: linha', form_id: 'bikebus_line', version: '2026121302' },
  survey: [
    { type: 'start', name: 'start' },
    { type: 'end', name: 'end' },
    contract,
    { type: 'text', name: 'line_code', label: 'Código da linha', required: 'yes', ...CODE('Código'),
      hint: 'Curto e igual em todas as versões desta linha. A volta tem o seu próprio código, por exemplo ALV-1 e ALV-1R.' },
    { type: 'select_one direction', name: 'direction', label: 'Sentido', required: 'yes' },
    { type: 'text', name: 'outbound_line', label: 'Código da linha de ida que esta volta acompanha', relevant: "${direction} = 'from_school'", ...CODE('Código') },
    { type: 'text', name: 'school', label: 'Escola', required: 'yes' },
    { type: 'integer', name: 'school_pupils', label: 'Alunos do 1.º ciclo na escola (opcional)', hint: 'Serve para medir a adesão.',
      constraint: '. >= 1 and . <= 5000', constraint_message: 'Entre 1 e 5000.' },
    { type: 'time', name: 'school_start', label: 'Hora de entrada na escola', required: 'yes', relevant: "${direction} = 'to_school'" },
    { type: 'time', name: 'school_end', label: 'Hora de saída da escola', required: 'yes', relevant: "${direction} = 'from_school'" },
    { type: 'select_multiple weekdays', name: 'weekdays', label: 'Dias em que a linha circula', required: 'yes' },
    { type: 'select_one line_status', name: 'status', label: 'Estado da linha', required: 'yes', default: 'active' },
    { type: 'date', name: 'valid_from', label: 'Em vigor desde', required: 'yes' },
    { type: 'geotrace', name: 'route', label: 'Percurso, no sentido da viagem', required: 'yes',
      hint: 'Da primeira à última paragem. Toca no mapa em cada esquina, ou percorre a linha com o GPS ligado.' },
    { type: 'note', name: 'stops_note', label: 'Paragens pela ordem da viagem. A escola é a última paragem na ida e a primeira na volta.' },
    { type: 'begin_repeat', name: 'stops', label: 'Paragem' },
    { type: 'calculate', name: 'order', calculation: 'position(..)' },
    { type: 'text', name: 'stop_id', label: 'Código da paragem ${order}', required: 'yes', ...CODE('Código'),
      hint: 'O mesmo código na ida, na volta e em todas as versões da linha, por exemplo ALV-P3. A escola também tem código.' },
    { type: 'text', name: 'stop_name', label: 'Nome da paragem', required: 'yes' },
    { type: 'geopoint', name: 'point', label: 'Local da paragem', required: 'yes' },
    { type: 'time', name: 'planned', label: 'Hora prevista', required: 'yes' },
    { type: 'select_one place', name: 'place', label: 'Tipo de local', required: 'yes' },
    { type: 'select_one yes_no', name: 'crossing', label: 'Para chegar aqui, as crianças têm de atravessar uma rua sem semáforo?', required: 'yes' },
    { type: 'image', name: 'photo', label: 'Fotografia (opcional)' },
    { type: 'text', name: 'stop_notes', label: 'Notas sobre a paragem' },
    { type: 'end_repeat' },
    { type: 'text', name: 'notes', label: 'Notas', appearance: 'multiline' },
  ],
  choices: [
    ...DIRECTION,
    ...YES_NO,
    ...list('weekdays', { mon: 'Segunda', tue: 'Terça', wed: 'Quarta', thu: 'Quinta', fri: 'Sexta' }),
    ...list('line_status', { active: 'Ativa', suspended: 'Suspensa', closed: 'Encerrada' }),
    ...list('place', { sidewalk: 'Passeio', square: 'Praça ou largo', park: 'Jardim ou parque', school_gate: 'Portão da escola', other: 'Outro' }),
  ],
};

/* ---------- F2: the trip, one submission per planned trip, done or cancelled ---------- */
// Filled by a maquinista riding a bike among children on a public road, so it is built for one hand and a glance:
// - while riding, each stop is one screen with two counters (girls, boys) and nothing else: no typing, no GPS, no
//   question to answer; what to count follows from the direction of the line and the role of the stop;
// - everything else (team, weather, changes of stop, first rides, incidents) is filled at the end, standing still;
// - the time of a stop is the phone's clock at the first child counted there, without a tap of its own.
// lines.csv and stops.csv are the form's media files (forms/media/), the single source of lines for any client.
// The submission is the contract, not this form: a later app (like Field Counter) posts the same paths and fills the
// same counts, and may add per-tap detail under names reserved in that contract.
const stopValue = (column) => `pulldata('stops', '${column}', 'name', concat(\${line}, '-', \${order}))`;
const TO = "${direction} = 'to_school'";
const HOME = "${direction} = 'from_school'";
const ON = `(${TO} and \${role} != 'terminal') or (${HOME} and \${role} = 'origin')`;
const OFF = `(${HOME} and \${role} != 'origin') or (${TO} and \${role} = 'terminal')`;
const DONE = "${status} = 'done'";
const SCHOOL_STOP = `(${TO} and \${role} = 'terminal') or (${HOME} and \${role} = 'origin')`;
const TRIP = {
  file: 'F2-trip.xlsx',
  settings: { form_title: 'Comboio de bicicletas: viagem', form_id: 'bikebus_trip', version: '2026121303' },
  survey: [
    { type: 'start', name: 'start' },
    { type: 'end', name: 'end' },
    contract,
    { type: 'calculate', name: 'source', calculation: "'kobocollect'" },

    // One screen before leaving: on a normal day only the line, and the line of the last trip is already chosen.
    { type: 'begin_group', name: 'setup', label: 'Viagem', appearance: 'field-list' },
    { type: 'select_one_from_file lines.csv', name: 'line', label: 'Linha', required: 'yes', default: '${last-saved#line}' },
    { type: 'date', name: 'trip_date', label: 'Data', required: 'yes', default: 'today()' },
    { type: 'select_one trip_status', name: 'status', label: 'A viagem realizou-se?', required: 'yes', default: 'done' },
    { type: 'select_one cancel_reason', name: 'cancel_reason', label: 'Porque foi cancelada?', required: 'yes', relevant: "${status} = 'cancelled'" },
    { type: 'text', name: 'cancel_note', label: 'Qual foi o motivo?', required: 'yes', relevant: "${cancel_reason} = 'other'" },
    { type: 'end_group' },
    { type: 'calculate', name: 'direction', calculation: "pulldata('lines', 'direction', 'name', ${line})" },
    { type: 'calculate', name: 'n_stops', calculation: "pulldata('lines', 'n_stops', 'name', ${line})" },

    // While riding: one screen per stop, school included.
    { type: 'begin_repeat', name: 'stops', label: 'Paragem', repeat_count: '${n_stops}', relevant: DONE, appearance: 'field-list' },
    { type: 'calculate', name: 'order', calculation: 'position(..)' },
    { type: 'calculate', name: 'stop_id', calculation: stopValue('stop_id') },
    { type: 'calculate', name: 'stop_name', calculation: stopValue('label') },
    { type: 'calculate', name: 'planned', calculation: stopValue('planned') },
    { type: 'calculate', name: 'role', calculation: stopValue('role') },
    { type: 'calculate', name: 'expected', calculation: stopValue('expected') },
    { type: 'calculate', name: 'stop_label', calculation: "concat(${order}, ' · ', ${stop_name}, ' · ', ${planned}, "
      + "if(${expected} != '', concat(' · esperadas ', ${expected}), ''), "
      + `if(${TO} and \${role} = 'terminal', ' · chegada: conta todas', ''), if(${HOME} and \${role} = 'origin', ' · partida: conta todas', ''))` },
    { type: 'note', name: 'stop_note', label: '${stop_label}' },
    counter('girls_on', 'Entraram: raparigas', ON),
    counter('boys_on', 'Entraram: rapazes', ON),
    counter('girls_off', 'Saíram: raparigas', OFF),
    counter('boys_off', 'Saíram: rapazes', OFF),
    { type: 'calculate', name: 'on_n', calculation: 'coalesce(${girls_on}, 0) + coalesce(${boys_on}, 0)' },
    { type: 'calculate', name: 'off_n', calculation: 'coalesce(${girls_off}, 0) + coalesce(${boys_off}, 0)' },
    { type: 'calculate', name: 'time', calculation: 'if(${on_n} + ${off_n} > 0, once(now()), \'\')' },
    { type: 'end_repeat' },
    { type: 'calculate', name: 'total_on', calculation: 'sum(${on_n})' },
    { type: 'calculate', name: 'total_off', calculation: 'sum(${off_n})' },

    // Standing still, at the end: one screen, then details only when something happened.
    { type: 'begin_group', name: 'wrapup', label: 'Depois da viagem', appearance: 'field-list', relevant: DONE },
    { type: 'note', name: 'totals_note', label: 'Entraram ${total_on} crianças e saíram ${total_off}.' },
    { type: 'note', name: 'mismatch_note', label: 'Não bate certo: revê as contagens, ou regista abaixo quem saiu ou entrou a meio.', relevant: '${total_on} != ${total_off}' },
    counter('leaders', 'Maquinistas', null, { default: '1', constraint: '. >= 1 and . <= 30', constraint_message: 'Entre 1 e 30.', hint: 'Adultos da equipa, contigo incluído.' }),
    counter('adults', 'Outros adultos que pedalaram com o comboio (pais, voluntários)', null, { constraint: '. >= 0 and . <= 50', constraint_message: 'Entre 0 e 50.' }),
    { type: 'select_one weather', name: 'weather', label: 'Tempo', required: 'yes' },
    { type: 'select_one yes_no', name: 'has_changes', label: 'Houve estreias, mudanças de paragem, ou alguém saiu ou entrou a meio?', required: 'yes', default: 'no' },
    { type: 'select_one yes_no', name: 'has_incidents', label: 'Houve alguma ocorrência?', required: 'yes', default: 'no' },
    { type: 'end_group' },

    // A child counted at a stop other than its own, a first ride, or someone who left or joined halfway. The child was
    // already counted where it got on or off; this says why that count differs from the usual.
    { type: 'begin_repeat', name: 'changes', label: 'O que foi diferente', relevant: "${has_changes} = 'yes'", appearance: 'field-list' },
    { type: 'select_one change_kind', name: 'what', label: 'O que aconteceu?', required: 'yes' },
    { type: 'select_one_from_file stops.csv', name: 'stop', label: 'Em que paragem?', required: 'yes', choice_filter: 'line = ${line}' },
    counter('count', 'Quantas crianças?', null, { default: '1', constraint: '. >= 1 and . <= 60', constraint_message: 'Entre 1 e 60.' }),
    { type: 'select_one yes_no', name: 'agreed', label: 'Foi combinado com os pais?', required: 'yes', relevant: "${what} = 'off_other_stop' or ${what} = 'off_halfway'" },
    { type: 'select_multiple other_reason', name: 'reason', label: 'Porquê? (se souberes)', relevant: "${what} = 'off_other_stop' or ${what} = 'on_other_stop'" },
    { type: 'note', name: 'agreed_note', label: 'Regista também como ocorrência.', relevant: "${agreed} = 'no'" },
    { type: 'end_repeat' },

    { type: 'begin_repeat', name: 'incidents', label: 'Ocorrência', relevant: "${has_incidents} = 'yes'", appearance: 'field-list' },
    { type: 'select_one incident_kind', name: 'kind', label: 'Tipo', required: 'yes' },
    { type: 'select_one severity', name: 'severity', label: 'Gravidade', required: 'yes' },
    { type: 'geopoint', name: 'point', label: 'Local (opcional, no mapa)', appearance: 'placement-map' },
    { type: 'text', name: 'note', label: 'O que aconteceu' },
    { type: 'end_repeat' },
    { type: 'text', name: 'notes', label: 'Notas (opcional)' },
  ],
  choices: [
    ...YES_NO,
    ...list('trip_status', { done: 'Sim', cancelled: 'Não, foi cancelada' }),
    ...list('cancel_reason', { weather: 'Mau tempo', no_staff: 'Faltaram maquinistas', strike: 'Greve', holiday: 'Feriado ou dia sem aulas', other: 'Outro' }),
    ...list('weather', { sunny: 'Sol', cloudy: 'Nublado', rain: 'Chuva', wind: 'Vento', cold: 'Frio' }),
    ...list('change_kind', { first_time: 'Estreia: veio pela primeira vez', on_other_stop: 'Entrou numa paragem que não é a sua',
      off_other_stop: 'Saiu numa paragem que não é a sua', off_halfway: 'Saiu a meio, a caminho da escola', on_halfway: 'Entrou a meio, a caminho de casa' }),
    ...list('other_reason', { family: 'Casa de familiares ou amigos', activity: 'Atividade ou ATL', other: 'Outro' }),
    ...list('incident_kind', { fall: 'Queda', mechanical: 'Avaria', car_conflict: 'Conflito com um carro', near_miss: 'Quase-acidente', delay: 'Atraso',
      unagreed_stop: 'Saída numa paragem não combinada', other: 'Outra' }),
    ...list('severity', { none: 'Sem ferimentos', minor: 'Ferimento ligeiro', medical: 'Precisou de assistência médica' }),
  ],
};

export const FORMS = [LINE, TRIP];
