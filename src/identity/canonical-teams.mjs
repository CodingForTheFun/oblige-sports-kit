// One team identity for every surface that compares opponents.
//
// exact keys with no aliases. Here a label resolves to one canonical id such
// as `NBA:BOS` or to nothing: abbreviations and their provider variants, full
// names, "City Nickname", and a nickname or city alone only when it is unique
// in its league. Two labels are the same team only when both resolve to the
// same id. Unknown labels fail closed: no match is ever guessed.

const TEAMS = Object.freeze({
  NBA: {
    ATL: ['Atlanta Hawks'], BOS: ['Boston Celtics'], BKN: ['Brooklyn Nets', 'BRK', 'BRO'],
    CHA: ['Charlotte Hornets', 'CHO'], CHI: ['Chicago Bulls'], CLE: ['Cleveland Cavaliers', 'Cavs'],
    DAL: ['Dallas Mavericks', 'Mavs'], DEN: ['Denver Nuggets'], DET: ['Detroit Pistons'],
    GSW: ['Golden State Warriors', 'GS', 'GSW'], HOU: ['Houston Rockets'], IND: ['Indiana Pacers'],
    LAC: ['Los Angeles Clippers', 'LA Clippers'], LAL: ['Los Angeles Lakers', 'LA Lakers'],
    MEM: ['Memphis Grizzlies'], MIA: ['Miami Heat'], MIL: ['Milwaukee Bucks'],
    MIN: ['Minnesota Timberwolves', 'Wolves'], NOP: ['New Orleans Pelicans', 'NO', 'NOR'],
    NYK: ['New York Knicks', 'NY'], OKC: ['Oklahoma City Thunder'], ORL: ['Orlando Magic'],
    PHI: ['Philadelphia 76ers', 'Philadelphia Sixers', 'Sixers'], PHX: ['Phoenix Suns', 'PHO'],
    POR: ['Portland Trail Blazers', 'Blazers'], SAC: ['Sacramento Kings'],
    SAS: ['San Antonio Spurs', 'SA'], TOR: ['Toronto Raptors'], UTA: ['Utah Jazz', 'UTAH'],
    WAS: ['Washington Wizards', 'WSH'],
  },
  WNBA: {
    ATL: ['Atlanta Dream'], CHI: ['Chicago Sky'], CON: ['Connecticut Sun', 'CONN'],
    DAL: ['Dallas Wings'], GSV: ['Golden State Valkyries', 'GS'], IND: ['Indiana Fever'],
    LV: ['Las Vegas Aces', 'LVA'], LA: ['Los Angeles Sparks', 'LAS'], MIN: ['Minnesota Lynx'],
    NY: ['New York Liberty', 'NYL'], PHX: ['Phoenix Mercury', 'PHO'], POR: ['Portland Fire'],
    SEA: ['Seattle Storm'], TOR: ['Toronto Tempo'], WAS: ['Washington Mystics', 'WSH'],
  },
  NFL: {
    ARI: ['Arizona Cardinals'], ATL: ['Atlanta Falcons'], BAL: ['Baltimore Ravens'],
    BUF: ['Buffalo Bills'], CAR: ['Carolina Panthers'], CHI: ['Chicago Bears'],
    CIN: ['Cincinnati Bengals'], CLE: ['Cleveland Browns'], DAL: ['Dallas Cowboys'],
    DEN: ['Denver Broncos'], DET: ['Detroit Lions'], GB: ['Green Bay Packers', 'GNB'],
    HOU: ['Houston Texans'], IND: ['Indianapolis Colts'], JAX: ['Jacksonville Jaguars', 'JAC'],
    KC: ['Kansas City Chiefs', 'KAN'], LV: ['Las Vegas Raiders', 'LVR'],
    LAC: ['Los Angeles Chargers', 'LA Chargers'], LAR: ['Los Angeles Rams', 'LA Rams', 'LA'],
    MIA: ['Miami Dolphins'], MIN: ['Minnesota Vikings'], NE: ['New England Patriots', 'NWE'],
    NO: ['New Orleans Saints', 'NOR'], NYG: ['New York Giants'], NYJ: ['New York Jets'],
    PHI: ['Philadelphia Eagles'], PIT: ['Pittsburgh Steelers'], SF: ['San Francisco 49ers', 'SFO', 'Niners'],
    SEA: ['Seattle Seahawks'], TB: ['Tampa Bay Buccaneers', 'TAM', 'Bucs'], TEN: ['Tennessee Titans'],
    WAS: ['Washington Commanders', 'WSH'],
  },
  MLB: {
    ARI: ['Arizona Diamondbacks', 'AZ', 'Dbacks'], ATH: ['Athletics', 'Oakland Athletics', 'OAK', 'As'],
    ATL: ['Atlanta Braves'], BAL: ['Baltimore Orioles'], BOS: ['Boston Red Sox'],
    CHC: ['Chicago Cubs'], CHW: ['Chicago White Sox', 'CWS'], CIN: ['Cincinnati Reds'],
    CLE: ['Cleveland Guardians'], COL: ['Colorado Rockies'], DET: ['Detroit Tigers'],
    HOU: ['Houston Astros'], KC: ['Kansas City Royals', 'KCR'], LAA: ['Los Angeles Angels', 'LA Angels'],
    LAD: ['Los Angeles Dodgers', 'LA Dodgers'], MIA: ['Miami Marlins'], MIL: ['Milwaukee Brewers'],
    MIN: ['Minnesota Twins'], NYM: ['New York Mets'], NYY: ['New York Yankees'],
    PHI: ['Philadelphia Phillies'], PIT: ['Pittsburgh Pirates'], SD: ['San Diego Padres', 'SDP'],
    SF: ['San Francisco Giants', 'SFG'], SEA: ['Seattle Mariners'], STL: ['St. Louis Cardinals', 'Saint Louis Cardinals'],
    TB: ['Tampa Bay Rays', 'TBR'], TEX: ['Texas Rangers'], TOR: ['Toronto Blue Jays'],
    WSH: ['Washington Nationals', 'WAS'],
  },
  NHL: {
    ANA: ['Anaheim Ducks'], BOS: ['Boston Bruins'], BUF: ['Buffalo Sabres'], CGY: ['Calgary Flames'],
    CAR: ['Carolina Hurricanes'], CHI: ['Chicago Blackhawks'], COL: ['Colorado Avalanche'],
    CBJ: ['Columbus Blue Jackets'], DAL: ['Dallas Stars'], DET: ['Detroit Red Wings'],
    EDM: ['Edmonton Oilers'], FLA: ['Florida Panthers'], LA: ['Los Angeles Kings', 'LAK'],
    MIN: ['Minnesota Wild'], MTL: ['Montreal Canadiens', 'Montréal Canadiens'], NSH: ['Nashville Predators'],
    NJ: ['New Jersey Devils', 'NJD'], NYI: ['New York Islanders'], NYR: ['New York Rangers'],
    OTT: ['Ottawa Senators'], PHI: ['Philadelphia Flyers'], PIT: ['Pittsburgh Penguins'],
    SJ: ['San Jose Sharks', 'SJS'], SEA: ['Seattle Kraken'], STL: ['St. Louis Blues', 'Saint Louis Blues'],
    TB: ['Tampa Bay Lightning', 'TBL'], TOR: ['Toronto Maple Leafs'], UTA: ['Utah Mammoth', 'Utah Hockey Club', 'UTAH'],
    VAN: ['Vancouver Canucks'], VGK: ['Vegas Golden Knights', 'VEG'], WSH: ['Washington Capitals', 'WAS'],
    WPG: ['Winnipeg Jets'],
  },
});

/** Upper-case alphanumerics only; strips a league prefix and presentation-only venue markers. */
export function teamToken(value) {
  return String(value ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/^(nfl|nba|wnba|mlb|nhl)[_:-]/i, '')
    .replace(/\s*\((?:H|A|HOME|AWAY)\)\s*$/i, '')
    .replace(/\s+(?:H|A|HOME|AWAY)$/i, '')
    .replace(/\bst\.?\s+/i, 'saint ')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/** NBA1H, NBA1Q, NFL2H and the like share their league's teams. */
export function teamLeague(sport) {
  const code = String(sport ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const base = code.replace(/(?:[1-4]Q|Q[1-4]|[12]H|H[12]|1P|2P|3P|P[1-3]|F5|1I)$/, '');
  return Object.hasOwn(TEAMS, base) ? base : null;
}

function buildLeagueIndex(league) {
  const index = new Map();
  const ambiguous = new Set();
  const add = (key, abbr) => {
    if (!key || ambiguous.has(key)) return;
    const known = index.get(key);
    if (known && known !== abbr) { index.delete(key); ambiguous.add(key); return; }
    index.set(key, abbr);
  };
  for (const [abbr, labels] of Object.entries(TEAMS[league])) {
    add(teamToken(abbr), abbr);
    for (const label of labels) {
      add(teamToken(label), abbr);
      const words = String(label).normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(Boolean);
      if (words.length >= 2) {
        // Nickname alone ("Celtics", "Red Sox"): last word, and last two words.
        add(teamToken(words.at(-1)), abbr);
        add(teamToken(words.slice(-2).join(' ')), abbr);
        // City alone ("Boston"): everything but the nickname.
        add(teamToken(words.slice(0, -1).join(' ')), abbr);
      }
    }
  }
  return index;
}

const INDEX = new Map(Object.keys(TEAMS).map((league) => [league, buildLeagueIndex(league)]));

/** `NBA:BOS` for any recognised label of a team in that sport's league; null otherwise. */
export function canonicalTeamId(sport, label) {
  const league = teamLeague(sport);
  if (!league) return null;
  const token = teamToken(label);
  if (!token) return null;
  const abbr = INDEX.get(league).get(token);
  return abbr ? `${league}:${abbr}` : null;
}

/**
 * Same team? Leagues with a table compare canonical ids and fail closed on any
 * unrecognised label. Other sports (soccer, college, individual sports) have no
 * table, so only an exact normalised-label match counts: never a substring.
 */
export function sameTeam(sport, a, b) {
  const league = teamLeague(sport);
  if (league) {
    const left = canonicalTeamId(league, a);
    const right = canonicalTeamId(league, b);
    return Boolean(left && right && left === right);
  }
  const left = teamToken(a);
  const right = teamToken(b);
  return Boolean(left && right && left === right);
}

export const CANONICAL_TEAM_LEAGUES = Object.freeze(Object.keys(TEAMS));
