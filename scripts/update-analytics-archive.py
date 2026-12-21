#!/usr/bin/env python3
"""Import an explicitly reviewed Jingbifen CC BY 4.0 release into six European archives.
Run from repo root; defaults to dry-run. No external requests; no production writes.
Only 2026/27 league phase for UCL and European first divisions. Extend configuration
and review copyright/source format separately for other competitions or seasons.
"""
import argparse,csv,datetime,hashlib,json,os
from collections import Counter
from pathlib import Path
from zoneinfo import ZoneInfo
A={39:('English Premier League','Europe/London',{'Arsenal':'Arsenal FC','Aston Villa':'Aston Villa FC','Brentford':'Brentford FC','Brighton & Hove Albion':'Brighton & Hove Albion FC','Chelsea':'Chelsea FC','Coventry City':'Coventry City FC','Crystal Palace':'Crystal Palace FC','Everton':'Everton FC','Fulham':'Fulham FC','Hull City':'Hull City AFC','Ipswich Town':'Ipswich Town FC','Leeds United':'Leeds United FC','Liverpool':'Liverpool FC','Manchester City':'Manchester City FC','Manchester United':'Manchester United FC','Newcastle United':'Newcastle United FC','Nottingham Forest':'Nottingham Forest FC','Sunderland':'Sunderland AFC','Tottenham Hotspur':'Tottenham Hotspur FC'}),
140:('Spanish La Liga','Europe/Madrid',{'Alavés':'Deportivo Alavés','Atlético Madrid':'Club Atlético de Madrid','Barcelona':'FC Barcelona','Celta Vigo':'RC Celta de Vigo','Deportivo':'RC Deportivo La Coruña','Elche':'Elche CF','Espanyol':'RCD Espanyol de Barcelona','Getafe':'Getafe CF','Levante':'Levante UD','Málaga':'Málaga CF','Osasuna':'CA Osasuna','Racing Santander':'Real Racing Club de Santander','Rayo Vallecano':'Rayo Vallecano de Madrid','Real Betis':'Real Betis Balompié','Real Madrid':'Real Madrid CF','Real Sociedad':'Real Sociedad de Fútbol','Sevilla':'Sevilla FC','Valencia':'Valencia CF','Villarreal':'Villarreal CF'}),
135:('Italian Serie A','Europe/Rome',{'Atalanta':'Atalanta BC','Bologna':'Bologna FC 1909','Cagliari':'Cagliari Calcio','Como':'Como 1907','Fiorentina':'ACF Fiorentina','Frosinone':'Frosinone Calcio','Genoa':'Genoa CFC','Internazionale':'FC Internazionale Milano','Juventus':'Juventus FC','Lazio':'SS Lazio','Lecce':'US Lecce','Monza':'AC Monza','Napoli':'SSC Napoli','Parma':'Parma Calcio 1913','Sassuolo':'US Sassuolo Calcio','Torino':'Torino FC','Udinese':'Udinese Calcio','Venezia':'Venezia FC'}),
78:('German Bundesliga','Europe/Berlin',{'Bayer Leverkusen':'Bayer 04 Leverkusen','Bayern Munich':'FC Bayern München','FC Cologne':'1. FC Köln','Hamburg SV':'Hamburger SV','Mainz':'1. FSV Mainz 05','SV Elversberg':'SV 07 Elversberg','Schalke 04':'FC Schalke 04','TSG Hoffenheim':'TSG 1899 Hoffenheim','Werder Bremen':'SV Werder Bremen'}),
61:('French Ligue 1','Europe/Paris',{'AS Monaco':'AS Monaco FC','Angers':'Angers SCO','Brest':'Stade Brestois 29','Le Mans':'Le Mans FC','Lens':'Racing Club de Lens','Lille':'Lille OSC','Lorient':'FC Lorient','Lyon':'Olympique Lyonnais','Marseille':'Olympique de Marseille','Nice':'OGC Nice','Paris Saint-Germain':'Paris Saint-Germain FC','Stade Rennais':'Stade Rennais FC 1901','Strasbourg':'RC Strasbourg Alsace','Toulouse':'Toulouse FC','Troyes':'ES Troyes AC'}),
2:('UEFA Champions League','Europe/Paris',{'Arsenal':'Arsenal FC (ENG)','Atlético Madrid':'Club Atlético de Madrid (ESP)','Barcelona':'FC Barcelona (ESP)','Bayern Munich':'FC Bayern München (GER)','Bodo/Glimt':'FK Bodø/Glimt (NOR)','Borussia Dortmund':'Borussia Dortmund (GER)','Club Brugge':'Club Brugge KV (BEL)','Galatasaray':'Galatasaray SK (TUR)','Internazionale':'FC Internazionale Milano (ITA)','Liverpool':'Liverpool FC (ENG)','Manchester City':'Manchester City FC (ENG)','Napoli':'SSC Napoli (ITA)','PSV Eindhoven':'PSV (NED)','Paris Saint-Germain':'Paris Saint-Germain FC (FRA)','Real Madrid':'Real Madrid CF (ESP)','Slavia Prague':'SK Slavia Praha (CZE)','Sporting CP':'Sporting Clube de Portugal (POR)','Villarreal':'Villarreal CF (ESP)'})}

REPO = "marksixdata/football-basketball-results"
LICENSE_HASH = "d54e82be7f6a85007566a1a00c6b1a3f6cd64256"
MIXED = "CC0-1.0 + CC-BY-4.0"

def blob_hash(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("license", type=Path)
    parser.add_argument("--blob", required=True, help="Reviewed source CSV Git blob SHA")
    parser.add_argument("--as-of", type=datetime.date.fromisoformat, required=True)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    if blob_hash(args.csv.read_bytes()) != args.blob:
        raise SystemExit("CSV differs from reviewed source SHA")
    if blob_hash(args.license.read_bytes()) != LICENSE_HASH:
        raise SystemExit("License changed; manual rights review required")
    raw = list(csv.DictReader(args.csv.open(encoding="utf-8", newline="")))
    required = {"date", "kickoff_time", "league", "home_team", "away_team", "home_score", "away_score", "home_ht_score", "away_ht_score"}
    if not raw or not required.issubset(raw[0]):
        raise SystemExit("Unexpected CSV schema")
    target = Path("src/lib/analytics/archives")
    staged = {}
    for league_id, (competition, tz, aliases) in A.items():
        location = target / f"{league_id}.json"
        archive = json.loads(location.read_text())
        if archive["license"] not in ("CC0-1.0", MIXED):
            raise SystemExit(f"Unexpected archive license: {league_id}")
        # Never silently cross competition, season, or source format boundaries.
        original = {tuple(r[1:4]): r for r in archive["rows"] if r[0] == 2026}
        names = {n for r in original.values() for n in r[2:4]}
        incoming = {}
        for row in raw:
            if row["league"] != competition or row["date"] < "2026-08-01":
                continue
            instant = datetime.datetime.fromisoformat(row["date"] + "T" + row["kickoff_time"]).replace(tzinfo=ZoneInfo("Asia/Shanghai"))
            day = instant.astimezone(ZoneInfo(tz)).date()
            # UCL league phase only; November/December data must not be extended into
            # the knockout phase without explicit score-status validation.
            if league_id == 2 and not datetime.date(2026,9,8) <= day <= datetime.date(2027,1,31):
                continue
            if day > args.as_of or day >= datetime.date(2027,7,1):
                continue
            home, away = (aliases.get(row[k], row[k]) for k in ("home_team", "away_team"))
            if not home or not away or home == away or (league_id != 2 and (home not in names or away not in names)):
                raise SystemExit(f"Unknown team mapping in {competition}: {home}, {away}")
            gf, ga = int(row["home_score"]), int(row["away_score"])
            if not all(0 <= x <= 30 for x in (gf, ga)):
                raise SystemExit("Invalid full-time score")
            hh = int(row["home_ht_score"]) if row["home_ht_score"] else None
            ah = int(row["away_ht_score"]) if row["away_ht_score"] else None
            if hh is None or ah is None or not (0 <= hh <= gf and 0 <= ah <= ga):
                hh = ah = None
            key = (day.isoformat(), home, away)
            value = [2026, *key, gf, ga, hh, ah]
            if key in incoming:
                raise SystemExit(f"Duplicate match in {competition}: {key}")
            incoming[key] = value
        overlap = original.keys() & incoming.keys()
        if original.keys() - incoming.keys():
            raise SystemExit(f"Source omits known current-season matches: {competition}")
        if any(original[k][4:6] != incoming[k][4:6] for k in overlap):
            raise SystemExit(f"Conflicting match scores: {competition}")
        if league_id == 2 and not original:
            counts = Counter(n for r in incoming.values() for n in r[2:4])
            if len(counts) != 36 or set(counts.values()) != {6}:
                raise SystemExit("UCL initial import must contain six league-phase games per team")
        if league_id == 2 and names and any(n not in names for r in incoming.values() for n in r[2:4]):
            raise SystemExit("Unknown UCL current-season team; review the source")
        added = [r for k, r in incoming.items() if k not in original]
        print(f"{competition}: {len(overlap)} matching existing; {len(added)} new; latest {max((r[1] for r in incoming.values()), default='none')}")
        if not added:
            continue
        archive["rows"].extend(added)
        archive["rows"].sort(key=lambda r: (r[1],r[2],r[3]))
        archive["license"] = MIXED
        archive["retrieved"] = args.as_of.isoformat()
        archive["sources"].append({"repo": REPO, "path": "football-results.csv", "blob": args.blob,
            "season": 2026, "rows": len(added), "totalEntries": len(incoming), "excluded": len(overlap),
            "license": "CC-BY-4.0"})
        staged[location] = archive
    if not args.apply:
        return
    for location, archive in staged.items():
        temp = location.with_suffix('.tmp')
        temp.write_text(json.dumps(archive, ensure_ascii=False, separators=(',',':'))+'\n',encoding='utf-8')
        os.replace(temp, location)
    counts = {}
    for location in target.glob('*.json'):
        archive = json.loads(location.read_text())
        counts[location.stem] = {"last": max(r[1] for r in archive["rows"]), "matches": len(archive["rows"])}
    catalog = Path('src/lib/analytics/archive-catalog.ts')
    catalog.write_text('export const ARCHIVE_COVERAGE: Record<number, { last: string; matches: number }> = '+json.dumps(counts,indent=2,sort_keys=True)+';\n')

if __name__ == '__main__':
    main()
