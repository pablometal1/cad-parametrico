// Labio y ranura (Lip & Groove) para tapas y cajas impresas en 3D: genera un escalón de encastre
// a partir de la cara plana del borde superior de una pieza vaciada, con holgura configurable.
import { cast, getOC, type AnyShape, type Face, type Wire } from 'replicad';
import type { LipGrooveFeature } from '../../document/types';
import { historyOf, NameBuilder, resolveFace, type NamedShape } from '../naming';
import { FeatureError, isValidShape } from '../occtUtils';

function bboxSpan(s: AnyShape): number {
  const [a, b] = s.boundingBox.bounds;
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

function alignToPlane(shape: AnyShape, face: Face, keep: { delete(): void }[]): AnyShape {
  const oc = getOC();
  const fc = face.center.toTuple();
  const fn = face.normalAt(face.center).toTuple();
  const [ob0, ob1] = shape.boundingBox.bounds;
  const oc0 = [(ob0[0] + ob1[0]) / 2, (ob0[1] + ob1[1]) / 2, (ob0[2] + ob1[2]) / 2];
  const offN = (oc0[0] - fc[0]) * fn[0] + (oc0[1] - fc[1]) * fn[1] + (oc0[2] - fc[2]) * fn[2];
  if (Math.abs(offN) <= 1e-5) return shape;
  const trsf = new oc.gp_Trsf();
  const vec = new oc.gp_Vec(-fn[0] * offN, -fn[1] * offN, -fn[2] * offN);
  trsf.SetTranslation(vec);
  const moved = new oc.BRepBuilderAPI_Transform(shape.wrapped, trsf, true);
  keep.push(trsf, vec, moved);
  const out = cast(moved.Shape());
  keep.push(out);
  return out;
}

export function runLipGroove(feature: LipGrooveFeature, input: NamedShape | null): NamedShape {
  const oc = getOC();
  if (!input) throw new FeatureError('No hay un sólido para crear el labio o ranura');
  if (!(feature.height > 0) || !Number.isFinite(feature.height)) {
    throw new FeatureError(`La altura debe ser mayor que 0 (es ${feature.height})`);
  }
  if (!(feature.width > 0) || !Number.isFinite(feature.width)) {
    throw new FeatureError(`El ancho debe ser mayor que 0 (es ${feature.width})`);
  }
  if (!(feature.clearance >= 0) || !Number.isFinite(feature.clearance)) {
    throw new FeatureError(`La holgura no puede ser negativa (es ${feature.clearance})`);
  }

  const faceIdx = resolveFace(input, feature.face);
  const face = input.shape.faces[faceIdx];
  if (face.geomType !== 'PLANE') throw new FeatureError('Labio y ranura requiere elegir la cara plana del borde (de una caja vaciada)');
  const allWires = face.wires;
  if (allWires.length < 2) {
    allWires.forEach((w) => w.delete());
    throw new FeatureError('La cara elegida no tiene borde interior: primero vaciá la caja y elegí la cara plana del borde');
  }

  const keep: { delete(): void }[] = [...allWires];
  try {
    const outer = face.clone().outerWire();
    keep.push(outer);
    const inner = allWires.find((w) => !w.isSame(outer));
    if (!inner) throw new FeatureError('No se encontró el contorno interior de la cara');

    // Construimos la cara del hueco interior y la expandimos hacia afuera del hueco.
    const mkInnerFace = new oc.BRepBuilderAPI_MakeFace(oc.TopoDS.Wire(inner.wrapped), true);
    keep.push(mkInnerFace);
    if (!mkInnerFace.IsDone()) throw new FeatureError('No se pudo armar la cara del contorno interior');
    const innerFace = cast(mkInnerFace.Shape()) as Face;
    keep.push(innerFace);

    const effWidth = feature.kind === 'lip'
      ? Math.max(0.1, feature.width - feature.clearance / 2)
      : feature.width + feature.clearance / 2;
    const innerSpan = bboxSpan(innerFace);
    let expanded: AnyShape | null = null;
    for (const signed of [effWidth, -effWidth]) {
      const mk = new oc.BRepOffsetAPI_MakeOffset(
        oc.TopoDS.Face(innerFace.wrapped),
        oc.GeomAbs_JoinType.GeomAbs_Intersection,
        false,
      );
      keep.push(mk);
      try {
        mk.Perform(signed, 0);
      } catch {
        continue;
      }
      if (!mk.IsDone()) continue;
      const s = alignToPlane(cast(mk.Shape()), face, keep);
      if (s.edges.length > 0 && bboxSpan(s) > innerSpan + 1e-4) {
        expanded = s;
        break;
      }
    }
    if (!expanded) throw new FeatureError('No se pudo calcular el escalón con ese ancho');
    const expWires: Wire[] = expanded.wires;
    if (expWires.length === 0) throw new FeatureError('No se pudo armar el contorno del escalón');

    const mkExpFace = new oc.BRepBuilderAPI_MakeFace(oc.TopoDS.Wire(expWires[0].wrapped), true);
    keep.push(mkExpFace);
    if (!mkExpFace.IsDone()) throw new FeatureError('No se pudo construir la cara del escalón');
    const expFace = cast(mkExpFace.Shape());
    keep.push(expFace);

    const n = face.normalAt(face.center).toTuple();
    const range = new oc.Message_ProgressRange();
    keep.push(range);

    let toolShape: AnyShape;
    if (feature.kind === 'lip') {
      // Labio macho: anillo (expFace - innerFace) extruido hacia afuera (+height) y unido.
      const cutRange = new oc.Message_ProgressRange();
      const ringAlgo = new oc.BRepAlgoAPI_Cut(expFace.wrapped, innerFace.wrapped, cutRange);
      keep.push(cutRange, ringAlgo);
      if (!ringAlgo.IsDone() || ringAlgo.HasErrors()) throw new FeatureError('No se pudo armar el perfil del labio');
      const ringFace = cast(ringAlgo.Shape());
      keep.push(ringFace);

      // Pequeña penetración de 0.05 mm hacia adentro para asegurar unión booleana limpia.
      const trsf = new oc.gp_Trsf();
      const shift = new oc.gp_Vec(-n[0] * 0.05, -n[1] * 0.05, -n[2] * 0.05);
      trsf.SetTranslation(shift);
      const movedRing = new oc.BRepBuilderAPI_Transform(ringFace.wrapped, trsf, true);
      const vec = new oc.gp_Vec(n[0] * (feature.height + 0.05), n[1] * (feature.height + 0.05), n[2] * (feature.height + 0.05));
      const prism = new oc.BRepPrimAPI_MakePrism(movedRing.Shape(), vec, false, true);
      keep.push(trsf, shift, movedRing, vec, prism);
      if (!prism.IsDone()) throw new FeatureError('No se pudo extruir el labio');
      toolShape = cast(prism.Shape());
      keep.push(toolShape);
    } else {
      // Ranura hembra: prisma desde +0.05 mm sobre la cara hacia -height dentro de la pared, restado.
      const trsf = new oc.gp_Trsf();
      const shift = new oc.gp_Vec(n[0] * 0.05, n[1] * 0.05, n[2] * 0.05);
      trsf.SetTranslation(shift);
      const movedExp = new oc.BRepBuilderAPI_Transform(expFace.wrapped, trsf, true);
      const vec = new oc.gp_Vec(-n[0] * (feature.height + 0.05), -n[1] * (feature.height + 0.05), -n[2] * (feature.height + 0.05));
      const prism = new oc.BRepPrimAPI_MakePrism(movedExp.Shape(), vec, false, true);
      keep.push(trsf, shift, movedExp, vec, prism);
      if (!prism.IsDone()) throw new FeatureError('No se pudo construir la ranura');
      toolShape = cast(prism.Shape());
      keep.push(toolShape);
    }

    const algo = feature.kind === 'lip'
      ? new oc.BRepAlgoAPI_Fuse(input.shape.wrapped, toolShape.wrapped, range)
      : new oc.BRepAlgoAPI_Cut(input.shape.wrapped, toolShape.wrapped, range);
    keep.push(algo);
    if (!algo.IsDone() || algo.HasErrors()) {
      throw new FeatureError(feature.kind === 'lip' ? 'No se pudo unir el labio al sólido' : 'No se pudo cortar la ranura en el sólido');
    }
    algo.SimplifyResult(true, true, 1e-6);
    const result = cast(algo.Shape());
    if (result.solids.length === 0 || !isValidShape(result)) {
      result.delete();
      throw new FeatureError('El labio/ranura no dio un sólido válido: probá con un ancho o altura menor');
    }
    const nb = new NameBuilder(result);
    nb.carry(input, historyOf(algo));
    return nb.finish(feature.id);
  } finally {
    keep.forEach((k) => k.delete());
  }
}
