// Minimal development-only declarations; no runtime dependencies.
declare module 'node:readline' {
  interface Interface {on(event:'line',cb:(line:string)=>void):this;close():void;}
  export function createInterface(options:{input:unknown}):Interface;
}
declare const process: {
  stdin:{pause():void};
  stdout:{write(text:string):boolean};
  stderr:{write(text:string):boolean};
};
