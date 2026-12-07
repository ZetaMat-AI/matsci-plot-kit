import * as THREE from 'three';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  applyRendererOutputColorSpace,
  disposeThreeHierarchy,
  isSharedThreeResource,
  markSharedThreeResource,
} from '../core/three/threeCompat';

describe('Three.js compatibility & GPU resource disposal', () => {
  it('disposes scene-owned geometries, materials, and textures while preserving shared caches', () => {
    const group = new THREE.Group();

    const ownedGeom = new THREE.BoxGeometry(1, 1, 1);
    const ownedGeomDispose = vi.spyOn(ownedGeom, 'dispose');
    const ownedTex = new THREE.Texture();
    const ownedTexDispose = vi.spyOn(ownedTex, 'dispose');
    const ownedMat = new THREE.MeshBasicMaterial({ map: ownedTex });
    const ownedMatDispose = vi.spyOn(ownedMat, 'dispose');

    const sharedGeom = markSharedThreeResource(new THREE.SphereGeometry(0.5, 8, 8));
    const sharedGeomDispose = vi.spyOn(sharedGeom, 'dispose');
    const sharedMat = markSharedThreeResource(new THREE.MeshBasicMaterial());
    const sharedMatDispose = vi.spyOn(sharedMat, 'dispose');

    expect(isSharedThreeResource(sharedGeom)).toBe(true);
    expect(isSharedThreeResource(ownedGeom)).toBe(false);

    group.add(new THREE.Mesh(ownedGeom, ownedMat));
    group.add(new THREE.Mesh(sharedGeom, sharedMat));

    disposeThreeHierarchy(group);

    expect(group.children).toHaveLength(0);
    expect(ownedGeomDispose).toHaveBeenCalledTimes(1);
    expect(ownedMatDispose).toHaveBeenCalledTimes(1);
    expect(ownedTexDispose).toHaveBeenCalledTimes(1);
    expect(sharedGeomDispose).not.toHaveBeenCalled();
    expect(sharedMatDispose).not.toHaveBeenCalled();
  });

  it('applies SRGBColorSpace safely across Three.js r152-r195+ renderers', () => {
    const fakeRenderer = { outputColorSpace: '' } as unknown as THREE.WebGLRenderer;
    applyRendererOutputColorSpace(fakeRenderer);
    expect(fakeRenderer.outputColorSpace).toBe(THREE.SRGBColorSpace);
  });
});
