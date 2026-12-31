// Los 32 equipos de la NFL: cómo los nombra la prensa en español e inglés y su jugador estrella.
// La estrella sólo se usa para la portada, con su foto libre de Wikimedia Commons (archivo de Commons).
// Revisar cada temporada: si un jugador cambia de equipo, cambiar nombre y archivo.
export type NflTeam = { abbr: string; name: string; pattern: RegExp; star: string; photo: string };

const t = (abbr: string, name: string, pattern: string, star: string, photo: string): NflTeam => ({
  abbr,
  name,
  pattern: new RegExp(`\\b(?:${pattern})\\b`, "i"),
  star,
  photo,
});

export const NFL_TEAMS: NflTeam[] = [
  t("ARI", "Arizona Cardinals", "Arizona Cardinals|Cardenales de Arizona|Cardinals de Arizona|Kyler Murray", "Kyler Murray",
    "7/73/Kyler_Murray_in_huddle_(50369475187)_(cropped).jpg"),
  t("ATL", "Atlanta Falcons", "Falcons|Halcones de Atlanta|Bijan Robinson", "Bijan Robinson",
    "4/45/Bijan_Robinson.png"),
  t("BAL", "Baltimore Ravens", "Ravens|Cuervos de Baltimore|Lamar Jackson", "Lamar Jackson",
    "b/ba/Lamar_Jackson_2020.jpg"),
  t("BUF", "Buffalo Bills", "Bills|Josh Allen", "Josh Allen",
    "9/95/Josh_Allen_SEPT2021_(cropped2).jpg"),
  t("CAR", "Carolina Panthers", "Carolina Panthers|Panteras de Carolina|Panthers de Carolina|Bryce Young", "Bryce Young",
    "3/3a/Bryce_Young_at_W.P.T._Hill_Field_-_2024_-_02_(cropped).jpg"),
  t("CHI", "Chicago Bears", "Bears|Osos de Chicago|Caleb Williams", "Caleb Williams",
    "8/87/Caleb_Williams_(54858668366)_(cropped).jpg"),
  t("CIN", "Cincinnati Bengals", "Bengals|Bengal[ií]es|Joe Burrow", "Joe Burrow",
    "0/09/LSU_Football_at_the_White_House_(49400533066)_(cropped).jpg"),
  t("CLE", "Cleveland Browns", "Browns|Caf[eé]s de Cleveland|Myles Garrett", "Myles Garrett",
    "b/b3/Myles_Garrett_(2021).jpg"),
  t("DAL", "Dallas Cowboys", "Cowboys|Vaqueros de Dallas|Dak Prescott", "Dak Prescott",
    "2/26/Dak_Prescott_WAS_@_DAL_2021_(cropped).jpg"),
  t("DEN", "Denver Broncos", "Broncos(?! de)|Bo Nix", "Bo Nix",
    "5/5b/Bo_Nix_2019.png"),
  t("DET", "Detroit Lions", "Detroit Lions|Leones de Detroit|Lions de Detroit|Jared Goff", "Jared Goff",
    "3/39/Jared_Goff_2022.jpg"),
  t("GB", "Green Bay Packers", "Packers|Empacadores|Jordan Love", "Jordan Love",
    "f/fe/Jordan_Love_(2019).png"),
  t("HOU", "Houston Texans", "Texans|Texanos de Houston|C\\. ?J\\. Stroud|CJ Stroud", "C. J. Stroud",
    "f/fd/CJ_Stroud_NFL_Combine_(cropped).png"),
  t("IND", "Indianapolis Colts", "Colts|Potros de Indian[aá]polis|Jonathan Taylor", "Jonathan Taylor",
    "b/bc/Jonathan_Taylor.jpg"),
  t("JAX", "Jacksonville Jaguars", "Jacksonville Jaguars|Jaguares de Jacksonville|Jaguars de Jacksonville|Trevor Lawrence", "Trevor Lawrence",
    "0/02/Trevor_Lawrence_SEP2022_(cropped).jpg"),
  t("KC", "Kansas City Chiefs", "Chiefs|Jefes de Kansas City|Patrick Mahomes|Mahomes|Travis Kelce", "Patrick Mahomes",
    "6/62/Patrick_Mahomes_in_the_Oval_Office_of_the_White_House_on_June_5,_2023_-_P20230605AS-0902_(cropped).jpg"),
  t("LV", "Las Vegas Raiders", "Raiders|Malosos|Maxx Crosby", "Maxx Crosby",
    "8/87/Maxx_Crosby_2025.jpg"),
  t("LAC", "Los Angeles Chargers", "Chargers|Cargadores de Los [AÁ]ngeles|Justin Herbert", "Justin Herbert",
    "4/48/Justin_Herbert_2021.jpg"),
  t("LAR", "Los Angeles Rams", "Rams|Carneros de Los [AÁ]ngeles|Matthew Stafford", "Matthew Stafford",
    "5/58/2026_Los_Angeles_Rams_Training_Camp_Hosted_at_Loyola_Marymount_University_-_Matt_Stafford_(cropped).jpg"),
  t("MIA", "Miami Dolphins", "Dolphins|Delfines de Miami|Tua Tagovailoa", "Tua Tagovailoa",
    "1/11/Tua_Tagovailoa_Miami_Dolphins_at_New_Orleans_Saints_2021_(cropped).jpg"),
  t("MIN", "Minnesota Vikings", "Vikings|Vikingos de Minnesota|Justin Jefferson", "Justin Jefferson",
    "2/24/Jefferson_2022.jpg"),
  t("NE", "New England Patriots", "Patriots|Patriotas de Nueva Inglaterra|Drake Maye", "Drake Maye",
    "c/c5/Drake_Maye_High_School.png"),
  t("NO", "New Orleans Saints", "New Orleans Saints|Santos de Nueva Orleans|Saints de Nueva Orleans|Alvin Kamara", "Alvin Kamara",
    "3/30/Mr._Kamara.jpg"),
  t("NYG", "New York Giants", "New York Giants|Gigantes de Nueva York|Giants de Nueva York|Malik Nabers", "Malik Nabers",
    "e/e0/Malik_Nabers_2024_Florida.jpg"),
  t("NYJ", "New York Jets", "New York Jets|Jets de Nueva York|Jets|Garrett Wilson", "Garrett Wilson",
    "4/41/2025_NYJ_offseason_-_Garrett_Wilson_interview_(cropped).png"),
  t("PHI", "Philadelphia Eagles", "Philadelphia Eagles|[AÁ]guilas de Filadelfia|Eagles de Filadelfia|Eagles|Jalen Hurts", "Jalen Hurts",
    "6/6e/Jalen_Hurts_11-14-22_(cropped).jpg"),
  t("PIT", "Pittsburgh Steelers", "Steelers|Acereros de Pittsburgh|T\\. ?J\\. Watt|TJ Watt", "T. J. Watt",
    "c/c7/TJ_Watt.jpg"),
  t("SF", "San Francisco 49ers", "49ers|Gambusinos|Christian McCaffrey", "Christian McCaffrey",
    "e/ee/Christian_McCaffrey_2019.jpg"),
  t("SEA", "Seattle Seahawks", "Seahawks|Halcones Marinos|Jaxon Smith-Njigba", "Jaxon Smith-Njigba",
    "f/f3/Jaxon_Smith-Njigba_FanDuel_Interview_(cropped).png"),
  t("TB", "Tampa Bay Buccaneers", "Buccaneers|Bucaneros de Tampa Bay|Bucs|Baker Mayfield", "Baker Mayfield",
    "f/fd/Baker_Mayfield_2018_(cropped).jpg"),
  t("TEN", "Tennessee Titans", "Tennessee Titans|Titanes de Tennessee|Titans de Tennessee|Titans|Cam Ward", "Cam Ward",
    "b/ba/Cam_Ward_2024.jpg"),
  t("WSH", "Washington Commanders", "Commanders|Comandantes de Washington|Jayden Daniels", "Jayden Daniels",
    "1/1c/2026_Commanders_vs_Bengals_-_Jayden_Daniel_Post-Game_Interview.jpg"),
];

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "");

/** Equipos que nombra una nota, en orden de aparición; primero el titular. Como mucho dos. */
export function nflTeamsIn(story: { title?: string | null; excerpt?: string | null }): NflTeam[] {
  const found = (text: string) =>
    NFL_TEAMS.flatMap((team) => {
      const m = team.pattern.exec(text) ?? team.pattern.exec(plain(text));
      return m ? [{ team, at: m.index }] : [];
    })
      .sort((a, b) => a.at - b.at)
      .map((x) => x.team);
  const title = story.title ?? "";
  const inTitle = found(title);
  const teams = inTitle.length ? inTitle : found(`${title}. ${story.excerpt ?? ""}`);
  return teams.slice(0, 2);
}

export const nflTeam = (abbr: string) => NFL_TEAMS.find((x) => x.abbr === abbr.toUpperCase()) ?? null;

/** Escudo oficial de cada equipo, tal como lo publica ESPN. */
export const nflLogo = (abbr: string) => `https://a.espncdn.com/i/teamlogos/nfl/500/${abbr.toLowerCase()}.png`;

/** Clave de la portada: «KC-BUF» o «KC». */
export const nflCoverKey = (teams: NflTeam[]) => teams.map((x) => x.abbr).join("-");

/** Miniatura de Commons a un ancho dado; `path` es «a/ab/Archivo.jpg» (ruta de Commons). */
export function commonsThumb(path: string, width: number) {
  const file = path.split("/").pop()!;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${path.split("/").map(encodeURIComponent).join("/")}/${width}px-${encodeURIComponent(file)}`;
}
export const commonsPage = (path: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(path.split("/").pop()!)}`;

/** Portada en JPEG (1200×675) para guardar como imagen de la nota. */
export const nflCoverUrl = (teams: NflTeam[]) =>
  `https://wsrv.nl/?url=${encodeURIComponent(`https://deldeporte.com/api/public/nfl-cover/${nflCoverKey(teams)}.svg`)}&w=1200&h=675&fit=cover&output=jpg&q=90`;
