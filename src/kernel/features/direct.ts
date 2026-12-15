// Modelado directo sobre caras: empujar/tirar, desfase de cara (inset) y ángulo de desmoldeo.
import { cast, getOC, makeCompound, makeCylinder, type AnyShape } from 'replicad';
import type { DraftFeature, OffsetFaceFeature, PushPullFeature } from '../../document/types';
import { edgeNames, historyOf, NameBuilder, resolveFace, type History, type NamedShape } from '../naming';
import { describeError, FeatureError, isValidShape } from '../occtUtils';
import { volume } from './measure';
import { cylinderOf } from './thread';

/**
 * Empujar/tirar caras planas o cilíndricas:
 * - Planas: prisma sobre su normal (positivo = agrega material, negativo = quita).
 * - Cilíndricas: agranda o achica el radio de barras/pernos y agujeros directo en 3D.
 */
export function runPushPull(feature: PushPullFeature, input: NamedShape | null): NamedShape {
  const oc = getOC();
  if (!input) throw new FeatureError('No hay un sólido para empujar o tirar');
  if (feature.faces.length === 0) throw new FeatureError('Elegí al menos una cara plana o cilíndrica');
  const d = feature.distance;
  if (!(Math.abs(d) > 0) || !Number.isFinite(d)) throw new FeatureError(`La distancia no puede ser 0 (es ${d})`);

  const indices = [...new Set(feature.faces.map((ref) => resolveFace(input, ref)))];
  const faces = indices.map((i) => input.shape.faces[i]);
  if (faces.some((f) => f.geomType !== 'PLANE' && f.geomType !== 'CYLINDRE')) {
    throw new FeatureError('Empujar/tirar funciona con caras planas o cilíndricas');
  }

  const { table, names: edgeNameList } = edgeNames(input);
  const prisms: { shape: AnyShape; history: History | null; cap: AnyShape | null; face: number }[] = [];
  const keep: { delete(): void }[] = [];
  const makeCyl = (origin: [number, number, number], axis: [number, number, number], radius: number, z0: number, z1: number): AnyShape => {
    const start: [number, number, number] = [origin[0] + axis[0] * z0, origin[1] + axis[1] * z0, origin[2] + axis[2] * z0];
    return makeCylinder(radius, z1 - z0, start, axis);
  };
  try {
    for (const [k, face] of faces.entries()) {
      if (face.geomType === 'PLANE') {
        const n = face.normalAt(face.center).toTuple();
        const vec = new oc.gp_Vec(n[0] * d, n[1] * d, n[2] * d);
        const prism = new oc.BRepPrimAPI_MakePrism(face.wrapped, vec, false, true);
        keep.push(vec, prism);
        if (!prism.IsDone()) throw new FeatureError('No se pudo extruir la cara');
        prisms.push({ shape: cast(prism.Shape()), history: historyOf(prism), cap: cast(prism.LastShape()), face: indices[k] });
      } else {
        // Cara cilíndrica: d > 0 agrega material (normal hacia afuera), d < 0 quita material.
        const c = cylinderOf(face);
        const pad = d < 0 ? 0.02 : 0;
        const z0 = c.z0 - pad;
        const z1 = c.z1 + pad;
        if (c.internal) {
          // Agujero: d > 0 achica el agujero (agrega tubo); d < 0 agranda el agujero (corta cilindro mayor).
          const rNew = c.radius - d;
          if (!(rNew > 1e-3)) throw new FeatureError('Tirar tanto cierra por completo el agujero');
          if (d > 0) {
            const outer = makeCyl(c.point, c.axis, c.radius + 0.01, z0, z1);
            const inner = makeCyl(c.point, c.axis, rNew, z0 - 0.05, z1 + 0.05);
            const r = new oc.Message_ProgressRange();
            const tube = new oc.BRepAlgoAPI_Cut(outer.wrapped, inner.wrapped, r);
            keep.push(outer, inner, r, tube);
            if (!tube.IsDone() || tube.HasErrors()) throw new FeatureError('No se pudo achicar el agujero');
            prisms.push({ shape: cast(tube.Shape()), history: null, cap: null, face: indices[k] });
          } else {
            const cyl = makeCyl(c.point, c.axis, rNew, z0, z1);
            prisms.push({ shape: cyl, history: null, cap: null, face: indices[k] });
          }
        } else {
          // Cilindro externo: d > 0 agranda radio (une cilindro mayor); d < 0 achica radio (corta tubo).
          const rNew = c.radius + d;
          if (!(rNew > 1e-3)) throw new FeatureError('Empujar tanto elimina el cilindro por completo');
          if (d > 0) {
            const cyl = makeCyl(c.point, c.axis, rNew, z0, z1);
            prisms.push({ shape: cyl, history: null, cap: null, face: indices[k] });
          } else {
            const outer = makeCyl(c.point, c.axis, c.radius + 0.05, z0, z1);
            const inner = makeCyl(c.point, c.axis, rNew, z0 - 0.05, z1 + 0.05);
            const r = new oc.Message_ProgressRange();
            const tube = new oc.BRepAlgoAPI_Cut(outer.wrapped, inner.wrapped, r);
            keep.push(outer, inner, r, tube);
            if (!tube.IsDone() || tube.HasErrors()) throw new FeatureError('No se pudo reducir el cilindro');
            prisms.push({ shape: cast(tube.Shape()), history: null, cap: null, face: indices[k] });
          }
        }
      }
    }

    // Herramienta con nombres: la tapa del prisma hereda los de la cara; los lados, los de la arista.
    const toolShape = prisms.length === 1 ? prisms[0].shape : makeCompound(prisms.map((p) => p.shape.clone()));
    const tb = new NameBuilder(toolShape);
    for (const p of prisms) {
      if (p.cap && p.history) {
        for (const n of input.names[p.face]) tb.addAll(p.cap, n);
        for (const e of input.shape.faces[p.face].edges) {
          const ei = table.indexOf(e.wrapped, e.hashCode);
          if (ei >= 0) tb.generated(p.history, e.wrapped, `${feature.id}:side:${edgeNameList[ei]}`);
        }
      } else {
        for (const f of p.shape.faces) {
          if (f.geomType === 'CYLINDRE') {
            for (const n of input.names[p.face]) tb.add(f.wrapped, n);
          }
        }
      }
    }
    const tool = tb.finish(feature.id);

    const range = new oc.Message_ProgressRange();
    const algo = d > 0
      ? new oc.BRepAlgoAPI_Fuse(input.shape.wrapped, tool.shape.wrapped, range)
      : new oc.BRepAlgoAPI_Cut(input.shape.wrapped, tool.shape.wrapped, range);
    keep.push(range, algo);
    if (!algo.IsDone() || algo.HasErrors()) throw new FeatureError(d > 0 ? 'No se pudo tirar de la cara' : 'No se pudo empujar la cara');
    algo.SimplifyResult(true, true, 1e-6);
    const result = cast(algo.Shape());
    if (result.solids.length === 0 || !isValidShape(result)) {
      result.delete();
      throw new FeatureError(d < 0 ? 'Empujar tanto deja la pieza sin material' : 'El resultado no es un sólido válido');
    }
    const history = historyOf(algo);
    const nb = new NameBuilder(result);
    // La cara original queda adentro (al tirar) o se borra (al empujar): sus nombres pasan a la tapa.
    nb.carry(input, history, { skip: new Set(indices) });
    nb.carry(tool, history);
    if (prisms.length > 1) toolShape.delete();
    return nb.finish(feature.id);
  } finally {
    keep.forEach((k) => k.delete());
    for (const p of prisms) {
      p.shape.delete();
      p.cap?.delete();
    }
  }
}

/**
 * Ángulo de desmoldeo (BRepOffsetAPI_DraftAngle): las caras giran sobre su intersección con el
 * plano neutro, alejándose de la dirección de desmolde con ángulo positivo (la pieza se angosta
 * hacia arriba, como para sacarla de un molde).
 */
export function runDraft(feature: DraftFeature, input: NamedShape | null): NamedShape {
  const oc = getOC();
  if (!input) throw new FeatureError('No hay un sólido para darle ángulo de desmoldeo');
  if (feature.faces.length === 0) throw new FeatureError('Elegí las caras a inclinar');
  const a = feature.angle;
  if (!(Math.abs(a) > 0 && Math.abs(a) < 89)) throw new FeatureError(`El ángulo tiene que estar entre 0 y 89° (es ${a})`);

  const neutral = input.shape.faces[resolveFace(input, feature.neutral)];
  if (neutral.geomType !== 'PLANE') throw new FeatureError('La cara neutra tiene que ser plana');
  const c = neutral.center.toTuple();
  // Dirección de desmolde: desde la cara neutra hacia adentro de la pieza.
  const n = neutral.normalAt(neutral.center).toTuple().map((x) => -x);
  const indices = [...new Set(feature.faces.map((ref) => resolveFace(input, ref)))];

  const keep: { delete(): void }[] = [];
  const pnt = new oc.gp_Pnt(c[0], c[1], c[2]);
  const dir = new oc.gp_Dir(n[0], n[1], n[2]);
  const pln = new oc.gp_Pln(pnt, dir);
  const draft = new oc.BRepOffsetAPI_DraftAngle(input.shape.wrapped);
  keep.push(pnt, dir, pln, draft);
  try {
    for (const i of indices) {
      const face = input.shape.faces[i];
      // Cada cara se inclina hacia adentro: el signo depende de para dónde mira respecto del desmolde.
      draft.Add(oc.TopoDS.Face(face.wrapped), dir, (a * Math.PI) / 180, pln, true);
      if (!draft.AddDone()) {
        throw new FeatureError('No se puede inclinar una de las caras (tiene que cortar al plano neutro y no ser paralela a él)');
      }
    }
    const range = new oc.Message_ProgressRange();
    keep.push(range);
    try {
      draft.Build(range);
    } catch (err) {
      throw new FeatureError(`No se pudo aplicar el desmoldeo (${describeError(err)})`);
    }
    if (!draft.IsDone()) throw new FeatureError('No se pudo aplicar el desmoldeo: probá con un ángulo menor o con otras caras');
    const result = cast(draft.Shape());
    if (result.solids.length === 0 || !isValidShape(result) || !(volume(result) > 0)) {
      result.delete();
      throw new FeatureError('El desmoldeo no dio un sólido válido: probá con un ángulo menor');
    }
    const nb = new NameBuilder(result);
    nb.carry(input, historyOf(draft));
    return nb.finish(feature.id);
  } finally {
    keep.forEach((k) => k.delete());
  }
}

/**
 * Desfase de cara (Inset): genera el contorno interior a `distance` mm del borde de cada cara
 * plana elegida y divide esa cara en marco perimetral + interior, listo para Empujar/tirar o
 * Extruir sin necesidad de crear un sketch.
 */
export function runOffsetFace(feature: OffsetFaceFeature, input: NamedShape | null): NamedShape {
  const oc = getOC();
  if (!input) throw new FeatureError('No hay un sólido para desfasar caras');
  if (feature.faces.length === 0) throw new FeatureError('Elegí al menos una cara plana');
  const d = feature.distance;
  if (!(d > 0) || !Number.isFinite(d)) throw new FeatureError(`La distancia debe ser mayor que 0 (es ${d})`);

  const indices = [...new Set(feature.faces.map((ref) => resolveFace(input, ref)))];
  const faces = indices.map((i) => input.shape.faces[i]);
  if (faces.some((f) => f.geomType !== 'PLANE')) throw new FeatureError('El desfase de cara solo funciona con caras planas');

  const keep: { delete(): void }[] = [];
  const toolShapes: AnyShape[] = [];
  const bboxSpan = (s: AnyShape) => {
    const [a, b] = s.boundingBox.bounds;
    return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  };
  try {
    for (const face of faces) {
      const faceSpan = bboxSpan(face);
      let chosen: AnyShape | null = null;
      // Según la orientación topológica de la cara (FORWARD/REVERSED), hacia adentro puede ser -d o +d.
      for (const signed of [-d, d]) {
        const mk = new oc.BRepOffsetAPI_MakeOffset(
          oc.TopoDS.Face(face.wrapped),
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
        const offsetShape = cast(mk.Shape());
        keep.push(offsetShape);
        if (offsetShape.edges.length === 0) continue;
        if (bboxSpan(offsetShape) < faceSpan - 1e-4) {
          chosen = offsetShape;
          break;
        }
      }
      if (!chosen) throw new FeatureError('La distancia es demasiado grande para esa cara: probá con un valor menor');
      // Bug conocido de OCCT BRepOffsetAPI_MakeOffset: en caras con TopLoc_Location (p. ej. tapa de
      // cilindro extruido) aplica la traslación dos veces. Si quedó fuera del plano, lo llevamos a él.
      const fc = face.center.toTuple();
      const fn = face.normalAt(face.center).toTuple();
      const [ob0, ob1] = chosen.boundingBox.bounds;
      const oc0 = [(ob0[0] + ob1[0]) / 2, (ob0[1] + ob1[1]) / 2, (ob0[2] + ob1[2]) / 2];
      const offN = (oc0[0] - fc[0]) * fn[0] + (oc0[1] - fc[1]) * fn[1] + (oc0[2] - fc[2]) * fn[2];
      if (Math.abs(offN) > 1e-5) {
        const trsf = new oc.gp_Trsf();
        const vec = new oc.gp_Vec(-fn[0] * offN, -fn[1] * offN, -fn[2] * offN);
        trsf.SetTranslation(vec);
        const moved = new oc.BRepBuilderAPI_Transform(chosen.wrapped, trsf, true);
        keep.push(trsf, vec, moved);
        chosen = cast(moved.Shape());
        keep.push(chosen);
      }
      const wires = chosen.wires;
      if (wires.length > 0) {
        for (const w of wires) {
          const mf = new oc.BRepBuilderAPI_MakeFace(oc.TopoDS.Wire(w.wrapped), true);
          keep.push(mf);
          if (mf.IsDone()) {
            const innerFace = cast(mf.Shape());
            keep.push(innerFace);
            toolShapes.push(innerFace);
          } else {
            toolShapes.push(w);
          }
        }
      } else {
        toolShapes.push(...chosen.edges);
      }
    }

    const args = new oc.NCollection_List_TopoDS_Shape();
    const tools = new oc.NCollection_List_TopoDS_Shape();
    const splitter = new oc.BRepAlgoAPI_Splitter();
    const range = new oc.Message_ProgressRange();
    keep.push(args, tools, splitter, range);
    args.Append(input.shape.wrapped);
    for (const t of toolShapes) tools.Append(t.wrapped);
    splitter.SetArguments(args);
    splitter.SetTools(tools);
    splitter.Build(range);
    if (!splitter.IsDone() || splitter.HasErrors()) {
      throw new FeatureError('No se pudo desfasar la cara con esa distancia: probá con un valor menor');
    }
    const result = cast(splitter.Shape());
    if (result.faces.length <= input.shape.faces.length || result.solids.length !== input.shape.solids.length || !isValidShape(result)) {
      result.delete();
      throw new FeatureError('No se pudo desfasar la cara con esa distancia: probá con un valor menor');
    }
    const history = historyOf(splitter);
    const nb = new NameBuilder(result);
    const splitSet = new Set(indices);
    nb.carry(input, history, { skip: splitSet });
    // Para las caras partidas, el nombre propio (inner/frame) va primero para que referencias nuevas
    // sobrevivan cambios de distancia, seguido de los nombres heredados de la cara original.
    for (const i of indices) {
      const origFace = input.shape.faces[i];
      const origNames = input.names[i];
      const origBase = origNames[0];
      const mods = history.modified(origFace.wrapped);
      if (mods.length >= 2) {
        const origEdges = origFace.edges;
        let innerIdx = 0;
        let frameIdx = 0;
        for (const m of mods) {
          const mf = cast(m);
          const touchesOuter = mf.edges.some((me) => origEdges.some((oe) => oe.isSame(me)));
          mf.delete();
          if (touchesOuter) nb.add(m, `${feature.id}:frame:${origBase}:${frameIdx++}`);
          else nb.add(m, `${feature.id}:inner:${origBase}:${innerIdx++}`);
          for (const oldName of origNames) nb.add(m, oldName);
        }
      } else {
        for (const m of mods) for (const oldName of origNames) nb.add(m, oldName);
      }
    }
    return nb.finish(feature.id);
  } finally {
    keep.forEach((k) => k.delete());
  }
}
