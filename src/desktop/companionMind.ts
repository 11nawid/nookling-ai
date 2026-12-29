import type { CharacterId } from '../art/characters';
import type { Expression } from '../art/math';

// Nearest-example policy over attention, stimulation, fatigue, and sociability.
// The continuous inputs integrate recent events, so a tap after a long rest and
// several taps during a greeting don't have the same outcome.
type Features = [number, number, number, number];
const examples: [Features, Expression][] = [
  [[0,0,0,0], 'thinking'], [[0,0,0,1], 'wonder'], [[0,0,0.9,0.5], 'sleepy'],
  [[0.8,0,0,0.15], 'shy'], [[0.8,0,0,0.85], 'happy'], [[0.5,0.1,0.4,0.5], 'wonder'],
  [[0.9,0.6,0,0.3], 'surprised'], [[1,0.8,0,0.85], 'excited'],
  [[1,1,0.1,0.3], 'confused'], [[0.9,0.4,0,0.75], 'smirk'],
];
const social: Record<CharacterId, number> = {cobalt:.36, sunflower:.73, ginger:.90, blonde:.65, crimson:.22, sleepy:.43, whimi:.83, deepface: 0.5};

export class CompanionMind {
  private age = 0;
  private sinceVisit = 0;
  private excitement = 0;
  private attention = 0;
  private next = 2;
  private wasNear = false;
  tap() { this.excitement = Math.min(1, this.excitement + .46); this.next = this.age; }
  step(dt: number, near: boolean, id: CharacterId): Expression | null {
    this.age += dt;
    this.sinceVisit = near ? 0 : this.sinceVisit + dt;
    this.excitement *= Math.exp(-dt / 4);
    this.attention += (Number(near) - this.attention) * (1 - Math.exp(-dt / .65));
    if (near && !this.wasNear) this.next = Math.min(this.next, this.age + .8);
    this.wasNear = near;
    if (this.age < this.next) return null;
    this.next = this.age + 3.2;
    const curiosity = .16 * Math.sin(this.age / 7);
    const input: Features = [this.attention, this.excitement, Math.min(1, this.sinceVisit / 48), social[id] + curiosity];
    let best = Infinity, mood: Expression = 'wonder';
    for (const [sample, expression] of examples) {
      const distance = sample.reduce((sum, value, i) => sum + (value - input[i]) ** 2, 0);
      if (distance < best) { best = distance; mood = expression; }
    }
    return mood;
  }
}

// Small on-device multinomial language classifier with Laplace smoothing.
const phrases: [Expression, string, string][] = [
  ['happy','hi hello hey morning greetings welcome friend happy great nice pleased good','It’s good to see you.'],
  ['love','thank thanks wonderful love sweet kind appreciate adore hug hugs lovely','That warmed my day.'],
  ['sad','sad lonely upset hurt tired rough bad awful miss crying stressed worried','That sounds hard. I can keep you company.'],
  ['laugh','haha lol funny joke kidding laugh silly hilarious giggle','You got a smile out of me.'],
  ['excited','won win celebrate amazing excited success finished finally yay awesome proud','That’s worth celebrating!'],
  ['sleepy','goodnight night bedtime rest sleep sleepy nap exhausted','I’ll settle down here with you.'],
  ['thinking','why how what curious question think explain puzzle wonder help','You’ve given me something to think about.'],
];
const words = (text: string) => text.toLowerCase().match(/[a-z]+/g) ?? [];
const sets = phrases.map(([, sample]) => new Set(words(sample)));
const dictionary = new Set(sets.flatMap(set => [...set]));
export function interpretMessage(text: string): { expression: Expression; reply: string } {
  const known = words(text).filter(word => dictionary.has(word));
  if (!known.length) return {expression:'wonder', reply:'I’m listening.'};
  const scores = sets.map(set => known.reduce((score, word) =>
    score + Math.log((set.has(word) ? 2 : 1) / (set.size + dictionary.size)), 0));
  const [expression, , reply] = phrases[scores.indexOf(Math.max(...scores))];
  return {expression, reply};
}
