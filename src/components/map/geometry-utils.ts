import * as THREE from 'three';

/** Assigns a single solid vertex colour to every vertex of `geo`. */
export function setVertexColor(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/** Multiplies an existing vertex colour (e.g. baked AO) by a tint, in place. */
export function multiplyVertexColor(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const attr = geo.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < attr.count; i++) {
    attr.setXYZ(i, attr.getX(i) * c.r, attr.getY(i) * c.g, attr.getZ(i) * c.b);
  }
  attr.needsUpdate = true;
  return geo;
}

/**
 * Merges several geometries (each carrying position/normal/color) into one
 * non-indexed BufferGeometry. Used to bake a multi-part prop (e.g. a tree's
 * trunk + foliage) into a single geometry so it can be instanced in one mesh.
 */
export function mergeColored(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = geos.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    if (!ng.attributes.normal) ng.computeVertexNormals();
    return ng;
  });

  let total = 0;
  for (const g of list) total += g.attributes.position.count;

  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  let off = 0;

  for (const g of list) {
    position.set(g.attributes.position.array as ArrayLike<number>, off * 3);
    normal.set(g.attributes.normal.array as ArrayLike<number>, off * 3);
    color.set(g.attributes.color.array as ArrayLike<number>, off * 3);
    off += g.attributes.position.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return merged;
}
