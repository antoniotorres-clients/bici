# Bike bus forms (KoboToolbox)

Two XLSForms for school bike buses ("comboios de bicicletas"). The kobo-viewer reads the submissions and analyses them
as a bike bus project.

| File | Form | Who, when | One submission per |
|---|---|---|---|
| `F1-line.xlsx` | Line (`bikebus_line`) | Coordination, at a desk or walking the route, when a line starts or changes | version of a line |
| `F2-trip.xlsx` | Trip (`bikebus_trip`) | A maquinista, in KoboCollect, on every planned trip, done or cancelled | trip |

The `.xlsx` files are generated: edit `definitions.mjs`, then run `node tools/build-forms.mjs` (or `npm run forms`).
`npm test` fails when a committed file differs from the definitions, and when the trip form stops being quick to fill.

## The trip form is filled on a bike

The maquinista rides among children on a public road. So:

- **Before leaving**, one screen: the line (the last one used is already chosen), the date (today) and whether the trip
  happened (yes). A normal day needs no tap here but "next".
- **While riding**, each stop is one screen with two counters and nothing else: girls and boys who got on, or who got
  off. No typing, no GPS, no question. The direction of the line and the role of the stop decide which pair shows, and
  the screen says how many children are expected there. The time of the stop is taken from the phone's clock at the
  first child counted, without a tap of its own.
- **At the end, standing still**, one screen: the totals as a check, the team, other adults, the weather, and two
  questions, "anything different?" and "any incident?", both "no" by default. Details are asked only after a "yes".

| Direction | Origin | Stops on the way | Terminal |
|---|---|---|---|
| To school | got on | got on | school: got off (all children) |
| Home | school: got on (all children) | got off | got off (all who are left) |

Tests keep it this way: a stop has exactly the four counters, each with 0 by default, and only two show at any stop.

## Lines, stops and directions

- A line runs one way. The way to school and the way home are two lines, each with its own code, route and times
  (`ALV-1`, `ALV-1R`); the line home names its line to school in `outbound_line`.
- The stops of a line are listed in travel order, and **the school is one of them**: the last stop on the way to school,
  the first on the way home. The first stop is the origin, the last the terminal, the others are stops on the way.
- A stop keeps its `stop_id` in both directions and in every version: by default a child gets off on the way home at
  the stop where it got on in the morning, the one closest to home.
- What differs from the usual is recorded at the end, in `changes`, always naming the stop: a first ride, a child who
  got on or off at a stop that is not its own (agreed with the parents beforehand), or a child who left the train
  before school or joined it on the way home. The child is already counted where it really got on or off; `changes`
  says why that count differs from the usual. A child who moves house for good changes stop in the enrolment, so in
  `expected`.

## Naming in Kobo

Name both forms with the same project code, so kobo-viewer groups them as one project: `T27001 Matosinhos - Linhas`
and `T27001 Matosinhos - Viagens`. Text before the code makes another project: `TEST - T26997 Comboios - Linhas` never
mixes with real data.

## The contract with kobo-viewer

The contract is the submission, not the form: any client that posts these paths, KoboCollect today or an app later,
is read the same way. kobo-viewer recognises each form by the names of its fields, never by labels. A form is:

- **a line form** when it has all of `line_code`, `route`, `stops/stop_id`, `stops/stop_name`, `stops/point`;
- **a trip form** when it has all of `setup/line`, `setup/trip_date`, `setup/status`, `stops/stop_id`, `stops/girls_on`,
  `stops/boys_on`, `stops/girls_off`, `stops/boys_off`.

A project with at least one line form and one trip form is a bike bus project; it may also hold other surveys (hands-up
counts, family surveys). Every form carries `bb_contract` (now `'1'`).

Rules:
- Never rename or remove a field, never move it to another group, and never change a choice value. Add new fields, and
  raise `bb_contract` when the meaning of an existing field changes. Labels and hints may change freely.
- Field names are English; labels are European Portuguese.
- Only counts are recorded: no child names or codes (owner decision of 2026-12-13; pseudonymous codes may come later).

### Line (F1)

| Field | Type | Meaning |
|---|---|---|
| `line_code` | text | Short code, the same in every version of the line |
| `direction` | `to_school`, `from_school` | |
| `outbound_line` | text | Line home only: the code of its line to school |
| `school` | text | School name |
| `school_pupils` | integer, optional | Pupils of the 1st cycle in the school, to measure take-up |
| `school_start`, `school_end` | time | Time classes start (to school) or end (home) |
| `weekdays` | multiple: `mon` to `fri` | Days the line runs |
| `status` | `active`, `suspended`, `closed` | |
| `valid_from` | date | First day of this version |
| `route` | geotrace | From the first stop to the last, in travel order |
| `stops/order` | calculated | Position, from 1 |
| `stops/stop_id` | text | Stable code of the place, shared by both directions |
| `stops/stop_name`, `stops/point`, `stops/planned` | text, geopoint, time | |
| `stops/place` | `sidewalk`, `square`, `park`, `school_gate`, `other` | Kind of place |
| `stops/crossing` | `yes`, `no` | Children must cross a street without traffic lights to reach it |
| `stops/photo`, `stops/stop_notes` | image, text | Optional |

The newest submission of a `line_code` is its current version; older ones stay as its history.

### Trip (F2)

| Field | Type | Meaning |
|---|---|---|
| `source` | calculated | `kobocollect`; an app sends its own name |
| `setup/line` | from `lines.csv` | Line code; the last one used by default |
| `setup/trip_date` | date | Today by default |
| `setup/status` | `done`, `cancelled` | `done` by default. A cancelled trip is recorded too, so the share of trips done can be measured |
| `setup/cancel_reason` | `weather`, `no_staff`, `strike`, `holiday`, `other` (+ `cancel_note`) | Only when cancelled |
| `direction`, `n_stops` | calculated from `lines.csv` | The direction is the line's, never asked |
| `stops` | repeat, one per stop of the line, school included | |
| `stops/order`, `stop_id`, `stop_name`, `planned`, `role`, `expected` | calculated from `stops.csv` | `role`: `origin`, `stop`, `terminal` |
| `stops/girls_on`, `stops/boys_on` | integer, counter, 0 by default | Children who got on, where getting on is counted |
| `stops/girls_off`, `stops/boys_off` | integer, counter, 0 by default | Children who got off; at the school on the way there, this is the arrival count |
| `stops/on_n`, `stops/off_n` | calculated | Children on and off at the stop |
| `stops/time` | calculated | Phone's clock at the first child counted at the stop; empty where nobody got on or off |
| `total_on`, `total_off` | calculated | Shown at the end as a check |
| `wrapup/leaders` | integer, counter, 1 by default | Maquinistas of the team |
| `wrapup/adults` | integer, counter | Parents and volunteers who rode along |
| `wrapup/weather` | `sunny`, `cloudy`, `rain`, `wind`, `cold` | |
| `wrapup/has_changes`, `wrapup/has_incidents` | `yes`, `no`, `no` by default | Open the two repeats below |
| `changes` | repeat | `what` (`first_time`, `on_other_stop`, `off_other_stop`, `off_halfway`, `on_halfway`), `stop` (from `stops.csv`, the line's stops), `count`, `agreed` (`yes`, `no`; for leaving at a stop not one's own or before school), `reason` (multiple: `family`, `activity`, `other`) |
| `incidents` | repeat | `kind` (`fall`, `mechanical`, `car_conflict`, `near_miss`, `delay`, `unagreed_stop`, `other`), `severity` (`none`, `minor`, `medical`), `point` (placed on a map, optional), `note` |
| `notes` | text | Optional |

Known limit of the KoboCollect version: other adults are a total for the trip, so the ratio of children per adult is
exact for the team and approximate for parents who joined halfway.

## Ready for an app

The trip form can later be replaced, on the phone, by an app like Field Counter, with no change to kobo-viewer:

- The app posts the same submission to the same Kobo form, with `source` set to its name and its version in
  `app_version` (to be added then). Like Field Counter: the trip is the session, each tap an event, the submission is
  locked on send and keeps one instanceID.
- It fills the same per-stop counts, so every analysis works with either client.
- It reads the lines from the same media files, `lines.csv` and `stops.csv`, which the phone account can download as
  KoboCollect does (to be confirmed when the app is built).
- Names reserved for what only an app can record, added to the form when the app exists: `track` (geotrace of the trip,
  from the phone's GPS), and a repeat `taps` (`time`, `stop` order, `kind`: `on`, `off`, `adult_on`, `adult_off`,
  `gender`) with one entry per tap. With them, kobo-viewer gets the time of every stop and the ratio per stretch with
  parents included; without them it uses the counts.

## Media files of the trip form

Upload both to the trip form in Kobo (Settings, Media), then redeploy. `media/` holds an invented example.

- `lines.csv`: `name` (line code), `label` (shown in the list), `direction`, `outbound` (line home only), `n_stops`,
  `departure` (planned time of the first stop).
- `stops.csv`: `name` (`<line>-<order>`), `label` (stop name), `line`, `order` (from 1), `stop_id`, `planned`, `role`
  (`origin` for the first, `terminal` for the last, `stop` otherwise), `expected` (children enrolled at that stop, a
  number, never names; empty at the school).

Each line needs exactly `n_stops` rows, ordered from 1, school included. A line home lists the same `stop_id` values as
its line to school, in reverse. For now both files are written by hand from the line forms; kobo-viewer will generate
them later.
