import { Expression } from './math';
import { EXTRA_CHARACTERS } from './editionContent';

export type CharacterId =
  | 'cobalt'
  | 'sunflower'
  | 'ginger'
  | 'blonde'
  | 'crimson'
  | 'sleepy'
  | 'whimi'
  | 'deepface';

export interface MouthStyle {
  baseHalfW: number;
  upperThickness: number;
  lowerThickness: number;
  lipUpperLight: string;
  lipUpper: string;
  lipUpperDeep: string;
  lipLower: string;
  lipLowerLight: string;
  skinBlend: string;
  seamColor: string;
  chinShadeRgb: string;
  underShadowRgb: string;
  outlineWidth?: number;
  outlineColor?: string;
  specularAlpha?: number;
  dimpleColor?: string;
  tongueTipColor?: string;
  tongueBaseColor?: string;
  /** Optional playful cheek/tongue-out look when idle on smirk/happy expressions */
  allowPlayfulTongue?: boolean;
  /** Petite cute line-art lips for stylized chibi characters */
  petite?: boolean;
}

export interface CharacterMeta {
  id: CharacterId;
  name: string;
  defaultExpression: Expression;
  thumbnail: string;
  stageBgHex: string;
  accentHex: string;
  pitchScale: number;
  rateScale: number;
  defaultVoice: string;
  mouth: MouthStyle;
  blushRgb: string;
  /** Signature eye style hint */
  eyeStyle: 'cobalt' | 'almond' | 'dual-teal' | 'lime-teal' | 'obsidian' | 'sleepy-bar' | 'aqua-swirl';
  /** If true, character keeps one eye playfully winked during idle smirk/happy */
  playfulWinkIdle?: boolean;
  /** If true, character rests with cute sleepy horizontal closed bars when expression is 'sleepy' */
  sleepyBarEyes?: boolean;
}

const COMMUNITY_CHARACTERS: readonly CharacterMeta[] = [
  {
    id: 'cobalt',
    name: 'Cobalt',
    defaultExpression: 'wonder',
    thumbnail: '/assets/previews/cobalt.png',
    stageBgHex: '#2f77ba',
    accentHex: '#D44F38',
    pitchScale: 1.0,
    rateScale: 1.0,
    defaultVoice: 'Kore',
    blushRgb: '228, 86, 72',
    eyeStyle: 'cobalt',
    mouth: {
      baseHalfW: 62,
      upperThickness: 15,
      lowerThickness: 20,
      lipUpperLight: '#E6674C',
      lipUpper: '#CE4B34',
      lipUpperDeep: '#AE3627',
      lipLower: '#E96E54',
      lipLowerLight: '#F39078',
      skinBlend: '#C64E3C',
      seamColor: 'rgba(62, 18, 15, 0.78)',
      chinShadeRgb: '244, 180, 162',
      underShadowRgb: '176, 66, 48',
      dimpleColor: '92, 34, 26',
    },
  },
  {
    id: 'sunflower',
    name: 'Sunny',
    defaultExpression: 'happy',
    thumbnail: '/assets/previews/sunflower.png',
    stageBgHex: '#f6f3e4',
    accentHex: '#d99e26',
    pitchScale: 1.04,
    rateScale: 1.01,
    defaultVoice: 'Zephyr',
    blushRgb: '232, 126, 98',
    eyeStyle: 'almond',
    mouth: {
      baseHalfW: 54,
      upperThickness: 9.5,
      lowerThickness: 12.5,
      lipUpperLight: '#F09D84',
      lipUpper: '#DE7B63',
      lipUpperDeep: '#B55744',
      lipLower: '#EA8D74',
      lipLowerLight: '#F6BA9E',
      skinBlend: '#ECBC92',
      seamColor: 'rgba(116, 52, 38, 0.78)',
      chinShadeRgb: '246, 206, 162',
      underShadowRgb: '184, 108, 72',
      specularAlpha: 0.45,
      dimpleColor: '140, 72, 52',
    },
  },
  {
    id: 'ginger',
    name: 'Poppy',
    defaultExpression: 'happy',
    thumbnail: '/assets/previews/ginger.png',
    stageBgHex: '#fdfbfa',
    accentHex: '#f05526',
    pitchScale: 1.12,
    rateScale: 1.06,
    defaultVoice: 'Puck',
    blushRgb: '244, 104, 118',
    eyeStyle: 'dual-teal',
    mouth: {
      baseHalfW: 48,
      upperThickness: 9,
      lowerThickness: 11,
      lipUpperLight: '#F56442',
      lipUpper: '#DC4728',
      lipUpperDeep: '#AA2F1C',
      lipLower: '#E95B3D',
      lipLowerLight: '#F68D74',
      skinBlend: '#F5BDB2',
      seamColor: 'rgba(166, 46, 24, 0.88)',
      chinShadeRgb: '247, 194, 183',
      underShadowRgb: '216, 118, 108',
      outlineWidth: 2.2,
      outlineColor: 'rgba(176, 48, 24, 0.6)',
      specularAlpha: 0.35,
      dimpleColor: '188, 72, 58',
      petite: true,
    },
  },
  {
    id: 'blonde',
    name: 'Daisy',
    defaultExpression: 'wonder',
    thumbnail: '/assets/previews/blonde.png',
    stageBgHex: '#50c975',
    accentHex: '#f27292',
    pitchScale: 1.14,
    rateScale: 1.02,
    defaultVoice: 'Kore',
    blushRgb: '242, 128, 118',
    eyeStyle: 'lime-teal',
    mouth: {
      baseHalfW: 44,
      upperThickness: 7.5,
      lowerThickness: 9.5,
      lipUpperLight: '#D88062',
      lipUpper: '#B56348',
      lipUpperDeep: '#8E4832',
      lipLower: '#DF8B70',
      lipLowerLight: '#F3B49E',
      skinBlend: '#FBE6C9',
      seamColor: 'rgba(128, 66, 44, 0.85)',
      chinShadeRgb: '252, 224, 192',
      underShadowRgb: '214, 134, 108',
      specularAlpha: 0.25,
      dimpleColor: '148, 86, 66',
      petite: true,
    },
  },
] as const;

export const CHARACTERS: readonly CharacterMeta[] = [...COMMUNITY_CHARACTERS,...EXTRA_CHARACTERS];
export const CHARACTER_MAP: Record<CharacterId, CharacterMeta> = Object.fromEntries(
  CHARACTERS.map((c) => [c.id, c])
) as Record<CharacterId, CharacterMeta>;

export function getCharacterMeta(id: string): CharacterMeta {
  return (CHARACTER_MAP as Record<string, CharacterMeta>)[id] ?? CHARACTER_MAP.cobalt;
}
