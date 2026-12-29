import { memo } from 'react';
import { CharacterId, getCharacterMeta } from '../art/characters';

// Static captures from Nookling's own artwork; never initialize a GPU renderer
// for the options webview or a character card.
export default memo(function CharacterPreview({ id }: { id: CharacterId }) {
  const { thumbnail } = getCharacterMeta(id);
  return <img src={thumbnail} width={120} height={140} alt="" aria-hidden="true"
    decoding="async" draggable={false} className="desktop-character-preview"
    style={{objectFit:'contain'}} />;
});
