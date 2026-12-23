// The squad card and shirt always share one player record.
// Jersey numbers and ratings are editable game data.
const batters = 5;
export const rules = { batters, bowlers: 3, wickets: batters - 1 };
export const pool = [
  ["Virat Kohli", 18, "Bat", 96, 84, 97, 91],
  ["Mahendra Singh Dhoni", 7, "Bat", 91, 96, 90, 96],
  ["Rohit Sharma", 45, "Bat", 94, 95, 94, 84],
  ["Chris Gayle", 333, "Bat", 89, 99, 82, 77, -1],
  ["Sourav Ganguly", 99, "Bat", 91, 88, 93, 81, -1],
  ["David Warner", 31, "Bat", 92, 92, 89, 95, -1],
  ["Vaibhav Suryavanshi", 9, "Bat", 85, 96, 86, 88, -1],
  ["Jasprit Bumrah", 93, "Pace", 97, 55, 71, 83],
  ["Pat Cummins", 30, "Pace", 91, 76, 78, 89],
  ["Brett Lee", 58, "Pace", 94, 73, 69, 87],
  ["Sunil Narine", 74, "Mystery spin", 95, 89, 79, 82, -1],
  ["Harbhajan Singh", 3, "Finger spin", 92, 65, 70, 85],
].map(([name, num, style, rating, power, timing, field, hand = 1], id) => ({
  id,
  name,
  hand,
  jersey: name.trim().split(/ +/).at(-1).toUpperCase(),
  num,
  style,
  rating,
  power,
  timing,
  field,
  role: style === "Bat" ? "BAT" : "BWL",
  bat: style === "Bat" ? rating : 40,
  bowl: style === "Bat" ? 20 : rating,
}));
// Team indexes 0–3 are stored in earlier saves. Order the menu separately.
export const teams = [
  // name, code, body, piping, shoulder, trousers, helmet, lettering, chest
  [
    "Royal Challengers Bengaluru",
    "RCB",
    "#ee1838",
    "#eec575",
    "#0a1634",
    "#de1030",
    "#bf9140",
    "#ffde91",
    "BENGALURU",
  ],
  [
    "Kolkata Knight Riders",
    "KKR",
    "#47237e",
    "#f3c44c",
    "#321555",
    "#362068",
    "#d5a942",
    "#ffdb71",
    "KOLKATA",
  ],
  [
    "Mumbai Indians",
    "MI",
    "#0056c5",
    "#f6bb42",
    "#043b9a",
    "#034aac",
    "#053998",
    "#ffe2a0",
    "MUMBAI",
  ],
  [
    "Chennai Super Kings",
    "CSK",
    "#ffda08",
    "#0853c0",
    "#ffdc0b",
    "#ffcf0c",
    "#ffcd18",
    "#0a388a",
    "CHENNAI",
  ],
  [
    "Rajasthan Royals",
    "RR",
    "#fb4a97",
    "#fcd799",
    "#0a245b",
    "#102a62",
    "#ed5397",
    "#ffffff",
    "RAJASTHAN",
  ],
  [
    "Sunrisers Hyderabad",
    "SRH",
    "#ff6611",
    "#14141d",
    "#191823",
    "#161723",
    "#f66710",
    "#161526",
    "HYDERABAD",
  ],
  [
    "Delhi Capitals",
    "DC",
    "#134cd8",
    "#fa2840",
    "#0c359e",
    "#113bc1",
    "#1243c2",
    "#ffffff",
    "DELHI",
  ],
  [
    "Punjab Kings",
    "PBKS",
    "#e51631",
    "#ffca61",
    "#123987",
    "#c9142b",
    "#ce1932",
    "#fff1da",
    "PUNJAB",
  ],
  [
    "Lucknow Super Giants",
    "LSG",
    "#ed2538",
    "#edc460",
    "#123aa5",
    "#0f3096",
    "#1043c0",
    "#ffffff",
    "LUCKNOW",
  ],
  [
    "Gujarat Titans",
    "GT",
    "#112441",
    "#dbb875",
    "#101d35",
    "#101e34",
    "#102038",
    "#f7e3b5",
    "GUJARAT",
  ],
].map(([name, code, color, trim, shoulder, pants, helmet, ink, city]) => ({
  name,
  code,
  color,
  trim,
  shoulder,
  pants,
  helmet,
  ink,
  city,
  players: pool,
}));
export const teamOrder = [1, 2, 3, 0, 4, 5, 6, 7, 8, 9];
export const player = (s, i) => teams[s.team].players[i],
  canBowl = (p) => p.role === "BWL";
export function squad(team, ids) {
  const pick = (b, n) =>
    pool
      .filter((p) => canBowl(p) === b)
      .slice(0, n)
      .map((p) => p.id);
  ids = ids ?? [...pick(false, rules.batters), ...pick(true, rules.bowlers)];
  const attack = ids.filter((i) => canBowl(pool[i])),
    bat = ids.filter((i) => !canBowl(pool[i]));
  return {
    team,
    xi: [...bat, ...attack],
    keeper: bat.includes(1) ? 1 : bat[0],
    attack,
    kit: 0,
    capt: bat[0],
  };
}
export function valid(s) {
  if (
    !s ||
    !Number.isInteger(s.team) ||
    !teams[s.team] ||
    !Array.isArray(s.xi) ||
    s.xi.length !== rules.batters + rules.bowlers ||
    new Set(s.xi).size !== s.xi.length ||
    !s.xi.every(
      (i, k) =>
        Number.isInteger(i) &&
        pool[i] &&
        canBowl(pool[i]) === k >= rules.batters,
    )
  )
    return "Check squad composition";
  if (
    !Array.isArray(s.attack) ||
    s.attack.length !== rules.bowlers ||
    s.attack.some((x, j) => s.xi[rules.batters + j] !== x) ||
    !s.xi.slice(0, rules.batters).includes(s.keeper)
  )
    return "Check bowling order and keeper";
  return "";
}
