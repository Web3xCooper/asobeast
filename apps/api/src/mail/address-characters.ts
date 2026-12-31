import { domainToASCII } from 'node:url';

const HIDDEN_CHARACTER =
  /[\p{C}\p{Default_Ignorable_Code_Point}\u2800]|(?! )\p{Z}/u;

function withoutIndex(characters: readonly string[], index: number): string {
  return characters.filter((_, position) => position !== index).join('');
}

function domainCharacterHides(
  characters: readonly string[],
  index: number,
  asciiName: string,
): boolean {
  return (
    HIDDEN_CHARACTER.test(characters[index]) &&
    (asciiName === '' ||
      domainToASCII(withoutIndex(characters, index)) === asciiName)
  );
}

function canDropFromLegacyDomain(
  characters: readonly string[],
  index: number,
  asciiName: string,
): boolean {
  const character = characters[index];
  if (!HIDDEN_CHARACTER.test(character)) return false;
  if (asciiName !== '') {
    return domainToASCII(withoutIndex(characters, index)) === asciiName;
  }
  return domainToASCII(`a${character}b.example`) === 'ab.example';
}

export function localPartHidesCharacter(localPart: string): boolean {
  return HIDDEN_CHARACTER.test(localPart);
}

export function domainHidesCharacter(domain: string): boolean {
  const asciiName = domainToASCII(domain);
  const characters = [...domain];
  return characters.some((_, index) =>
    domainCharacterHides(characters, index, asciiName),
  );
}

export function withoutHiddenDomainCharacters(domain: string): string {
  const asciiName = domainToASCII(domain);
  const characters = [...domain];
  return characters
    .filter(
      (_, index) => !canDropFromLegacyDomain(characters, index, asciiName),
    )
    .join('');
}
