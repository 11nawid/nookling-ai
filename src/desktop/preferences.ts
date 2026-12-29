import { CHARACTERS, CharacterId } from '../art/characters';
import { available } from './edition';

export function validCharacter(value: string | null): CharacterId {
  return CHARACTERS.find((character) => character.id === value && available(character.id))?.id ?? 'cobalt';
}

export function frameInterval(interacting: boolean, speaking: boolean): number {
  return interacting || speaking ? 1000 / 60 : 1000 / 20;
}

export function canvasPoint(x: number, y: number, width: number, height: number, pixelWidth: number, pixelHeight: number) {
  if (x < 0 || y < 0 || x >= width || y >= height || width <= 0 || height <= 0) return null;
  return { x: Math.min(pixelWidth - 1, Math.floor(x / width * pixelWidth)), y: Math.min(pixelHeight - 1, Math.floor(y / height * pixelHeight)) };
}
