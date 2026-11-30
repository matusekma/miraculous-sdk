// Source-only experiment configuration. No runtime overrides or opponent identities.
export const OPTIONS = { sequence: true, softTerritory: false };
export function num(_key:string, value:number):number { return value; }
export function str(_key:string, value:string):string { return value; }
