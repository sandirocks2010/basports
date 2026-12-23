export const venues = [
  ["Eden Gardens", "Kolkata", 67, 0.56],
  ["Wankhede Stadium", "Mumbai", 64, 0.62],
  ["M. Chinnaswamy", "Bengaluru", 61, 0.59],
  ["Chepauk", "Chennai", 70, 0.5],
];
export const clamp = (x, l, h) => Math.max(l, Math.min(h, x)),
  rand = () => Math.random() * 2 - 1;
import { player } from "./roster.js";
export const bat = (g) => g.sides[g.side],
  field = (g) => g.sides[1 - g.side],
  striker = (g) => player(bat(g), g.on),
  bowler = (g) => player(field(g), g.bw),
  ov = (n) => Math.floor(n / 6) + "." + (n % 6);
