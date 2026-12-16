import type * as THREE from 'three';

export interface CadRenderPart {
  id: string;
  name: string;
  geometry: THREE.BufferGeometry;
  color?: string;
}

export declare function openRenderStudio(parts: CadRenderPart[], designName?: string): boolean;
