import type { ArednNode } from '../lib/aredn.ts';

export function radioSettings(node: ArednNode): string {
  if (node.status !== 'on') return '';
  return [
    node.freq ? `${(Number(node.freq) / 1000).toFixed(1)} GHz` : '',
    node.channel ? `ch ${node.channel}` : '',
    node.chanbw ? `${node.chanbw} MHz` : '',
  ].filter(Boolean).join(' · ');
}
