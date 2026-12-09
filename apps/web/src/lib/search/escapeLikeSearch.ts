export function escapeLikeSearch(value: string) {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

