// Relieve / Grabado sobre caras cilíndricas (Emboss / Wrap): envuelve los contornos cerrados
// de un sketch (texto, logos, figuras) alrededor de un cilindro y los une (relieve) o resta (grabado).
import { assembleWire, cast, getOC, makeCompound, makeLine, type AnyShape, type Edge, type Face, type Wire } from 'replicad';
import { cross, normalize, type Vec3 } from '../../document/planes';
import type { EmbossFeature } from '../../document/types';
import { NameBuilder, resolveFace, type NamedShape } from '../naming';
import { FeatureError, isValidShape } from '../occtUtils';
import { combine } from './boolean';
import { buildSketchFaces, hasProfiles, type EvaluatedSketch } from './sketch';
import { cylinderOf } from './thread';

/** Convierte un wire del sketch a una polilínea cerrada en coordenadas 2D (u, v) del plano del sketch. */
function sampleWire2D(wire: Wire, sketch: EvaluatedSketch): [number, number][] {
  const { origin, xDir, yDir } = sketch.frame;
  const toUV = (p: Vec3): [number, number] => {
    const dx = p[0] - origin[0];
    const dy = p[1] - origin[1];
    const dz = p[2] - origin[2];
    return [
      dx * xDir[0] + dy * xDir[1] + dz * xDir[2],
      dx * yDir[0] + dy * yDir[1] + dz * yDir[2],
    ];
  };
  const near = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-4;
  const raw = wire.edges;
  if (raw.length === 0) return [];
  // Ordenamos aristas en cadena cerrada
  const left = raw.slice();
  const first = left.shift()!;
  const ordered: { edge: Edge; rev: boolean }[] = [{ edge: first, rev: false }];
  let tail = first.endPoint.toTuple();
  while (left.length) {
    const idx = left.findIndex((e) => near(e.startPoint.toTuple(), tail) || near(e.endPoint.toTuple(), tail));
    if (idx < 0) break;
    const e = left.splice(idx, 1)[0];
    const rev = !near(e.startPoint.toTuple(), tail);
    ordered.push({ edge: e, rev });
    tail = (rev ? e.startPoint : e.endPoint).toTuple();
  }

  const pts: [number, number][] = [];
  for (const { edge, rev } of ordered) {
    const segs = edge.geomType === 'LINE' ? Math.max(1, Math.min(8, Math.ceil(edge.length / 2))) : Math.max(8, Math.min(20, Math.ceil(edge.length / 1.2)));
    for (let k = 0; k < segs; k++) {
      const f = k / segs;
      const t = rev ? 1 - f : f;
      const p = edge.pointAt(t);
      pts.push(toUV(p.toTuple() as Vec3));
      p.delete();
    }
  }
  return pts;
}

/** Construye un wire 3D cerrado envolviendo puntos (u, v) sobre un cilindro de radio `r`. */
function wrappedWire(
  pts: [number, number][],
  cx: number,
  cy: number,
  r: number,
  refR: number,
  baseAngle: number,
  zBase: number,
  origin: Vec3,
  uAxis: Vec3,
  vAxis: Vec3,
  wAxis: Vec3,
): Wire {
  const mapPt = (u: number, v: number): Vec3 => {
    const theta = baseAngle + (u - cx) / refR;
    const z = zBase + (v - cy);
    const ca = Math.cos(theta);
    const sa = Math.sin(theta);
    return [
      origin[0] + uAxis[0] * r * ca + vAxis[0] * r * sa + wAxis[0] * z,
      origin[1] + uAxis[1] * r * ca + vAxis[1] * r * sa + wAxis[1] * z,
      origin[2] + uAxis[2] * r * ca + vAxis[2] * r * sa + wAxis[2] * z,
    ];
  };
  const world = pts.map(([u, v]) => mapPt(u, v));
  const edges: Edge[] = [];
  try {
    for (let i = 0; i < world.length; i++) {
      const a = world[i];
      const b = world[(i + 1) % world.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 1e-5) continue;
      edges.push(makeLine(a, b));
    }
    return assembleWire(edges);
  } finally {
    edges.forEach((e) => e.delete());
  }
}

/** Sólido radial entre radio `rA` y radio `rB`: paredes regladas + tapas cilíndricas exactas. */
function radialLoftSolid(
  pts: [number, number][],
  cx: number,
  cy: number,
  rA: number,
  rB: number,
  refR: number,
  baseAngle: number,
  zBase: number,
  origin: Vec3,
  uAxis: Vec3,
  vAxis: Vec3,
  wAxis: Vec3,
): AnyShape {
  const oc = getOC();
  const rMin = Math.min(rA, rB);
  const rMax = Math.max(rA, rB);
  const wA = wrappedWire(pts, cx, cy, rMin, refR, baseAngle, zBase, origin, uAxis, vAxis, wAxis);
  const wB = wrappedWire(pts, cx, cy, rMax, refR, baseAngle, zBase, origin, uAxis, vAxis, wAxis);
  const keep: { delete(): void }[] = [wA, wB];

  // Superficies cilíndricas exactas para cerrar las tapas interior y exterior
  const makeCylFace = (r: number, wire: Wire): AnyShape => {
    const p = new oc.gp_Pnt(origin[0], origin[1], origin[2]);
    const zDir = new oc.gp_Dir(wAxis[0], wAxis[1], wAxis[2]);
    const xDir = new oc.gp_Dir(uAxis[0], uAxis[1], uAxis[2]);
    const ax3 = new oc.gp_Ax3(p, zDir, xDir);
    const cyl = new oc.gp_Cylinder(ax3, r);
    const mk = new oc.BRepBuilderAPI_MakeFace(cyl, oc.TopoDS.Wire(wire.wrapped), true);
    keep.push(p, zDir, xDir, ax3, cyl, mk);
    if (!mk.IsDone()) throw new FeatureError('No se pudo cerrar la cara cilíndrica del relieve');
    const f = cast(mk.Shape());
    keep.push(f);
    return f;
  };

  try {
    const loft = new oc.BRepOffsetAPI_ThruSections(false, true, 1e-5);
    const range = new oc.Message_ProgressRange();
    keep.push(loft, range);
    loft.AddWire(oc.TopoDS.Wire(wA.wrapped));
    loft.AddWire(oc.TopoDS.Wire(wB.wrapped));
    loft.Build(range);
    if (!loft.IsDone()) throw new FeatureError('No se pudo envolver el contorno sobre el cilindro');
    const walls = cast(loft.Shape());
    keep.push(walls);

    const capIn = makeCylFace(rMin, wA);
    const capOut = makeCylFace(rMax, wB);

    const sew = new oc.BRepBuilderAPI_Sewing(1e-3, true, true, true, false);
    const sewRange = new oc.Message_ProgressRange();
    keep.push(sew, sewRange);
    sew.Add(walls.wrapped);
    sew.Add(capIn.wrapped);
    sew.Add(capOut.wrapped);
    sew.Perform(sewRange);
    const sewed = sew.SewedShape();
    const shell = oc.TopoDS.Shell(sewed);
    const mkSolid = new oc.BRepBuilderAPI_MakeSolid(shell);
    keep.push(sewed, shell, mkSolid);
    if (!mkSolid.IsDone()) throw new FeatureError('No se pudo cerrar el sólido del relieve cilíndrico');
    const solid = cast(mkSolid.Shape());
    // Asegurar orientación positiva hacia afuera
    const fixer = new oc.ShapeFix_Solid(oc.TopoDS.Solid(solid.wrapped));
    const fixRange = new oc.Message_ProgressRange();
    keep.push(fixer, fixRange);
    fixer.Perform(fixRange);
    const fixed = cast(fixer.Solid());
    solid.delete();
    if (fixed.solids.length === 0 || !isValidShape(fixed)) {
      fixed.delete();
      throw new FeatureError('El relieve/grabado cilíndrico resultó inválido: probá con menor profundidad');
    }
    return fixed;
  } finally {
    keep.forEach((k) => k.delete());
  }
}

export function runEmboss(feature: EmbossFeature, sketch: EvaluatedSketch, input: NamedShape | null): NamedShape {
  const oc = getOC();
  if (!input) throw new FeatureError('No hay un sólido para envolver el relieve o grabado');
  if (!hasProfiles(sketch)) throw new FeatureError('El sketch no tiene contornos cerrados (texto o figuras)');
  const depth = feature.depth;
  if (!(Math.abs(depth) > 0) || !Number.isFinite(depth)) {
    throw new FeatureError(`La profundidad no puede ser 0 (es ${depth})`);
  }

  const face = input.shape.faces[resolveFace(input, feature.face)];
  const cyl = cylinderOf(face);
  const wAxis = normalize(cyl.axis);
  const ref: Vec3 = Math.abs(wAxis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const uAxis = normalize(cross(ref, wAxis));
  const vAxis = normalize(cross(wAxis, uAxis));

  const sign = cyl.internal ? -1 : 1;
  const isRelief = depth > 0;
  const pen = 0.25;
  const rA = isRelief ? cyl.radius - sign * pen : cyl.radius + sign * pen;
  const rB = cyl.radius + sign * depth;
  if (!(rA > 0.1 && rB > 0.1)) throw new FeatureError('La profundidad supera el radio del cilindro');

  const baseAngle = ((feature.angle ?? 0) * Math.PI) / 180;
  const zBase = (cyl.z0 + cyl.z1) / 2 + (feature.offsetZ ?? 0);

  const faces: Face[] = buildSketchFaces(sketch);
  const allPolys: { outer: [number, number][]; holes: [number, number][][] }[] = [];
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  try {
    for (const f of faces) {
      const outerW = f.clone().outerWire();
      const holeWs = f.wires.filter((w) => !w.isSame(outerW));
      const outer = sampleWire2D(outerW, sketch);
      const holes = holeWs.map((hw) => sampleWire2D(hw, sketch)).filter((p) => p.length >= 3);
      outerW.delete();
      holeWs.forEach((hw) => hw.delete());
      if (outer.length >= 3) {
        for (const [u, v] of outer) {
          if (u < minU) minU = u;
          if (u > maxU) maxU = u;
          if (v < minV) minV = v;
          if (v > maxV) maxV = v;
        }
        allPolys.push({ outer, holes });
      }
    }
  } finally {
    faces.forEach((f) => f.delete());
  }

  if (allPolys.length === 0) throw new FeatureError('No se encontraron contornos válidos en el sketch');
  const cx = (minU + maxU) / 2;
  const cy = (minV + maxV) / 2;

  const solids: AnyShape[] = [];
  try {
    for (const poly of allPolys) {
      let piece = radialLoftSolid(poly.outer, cx, cy, rA, rB, cyl.radius, baseAngle, zBase, cyl.point, uAxis, vAxis, wAxis);
      for (const h of poly.holes) {
        const holeSolid = radialLoftSolid(h, cx, cy, rA - sign * 0.1, rB + sign * 0.1, cyl.radius, baseAngle, zBase, cyl.point, uAxis, vAxis, wAxis);
        const r = new oc.Message_ProgressRange();
        const cut = new oc.BRepAlgoAPI_Cut(piece.wrapped, holeSolid.wrapped, r);
        r.delete();
        holeSolid.delete();
        if (cut.IsDone() && !cut.HasErrors()) {
          const next = cast(cut.Shape());
          piece.delete();
          piece = next;
        }
        cut.delete();
      }
      solids.push(piece);
    }

    const toolShape = solids.length === 1 ? solids[0] : makeCompound(solids);
    const tb = new NameBuilder(toolShape);
    toolShape.faces.forEach((f, i) => tb.add(f.wrapped, `${feature.id}:emboss:${i}`));
    const tool = tb.finish(feature.id);
    if (solids.length > 1) solids.forEach((s) => s.delete());
    return combine(isRelief ? 'join' : 'cut', input, tool, feature.id);
  } catch (err) {
    solids.forEach((s) => s.delete());
    throw err;
  }
}
