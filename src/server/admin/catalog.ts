// Administration des prestations pub, de leurs options et des formules de cours (tarifs en FCFA entiers). Sans « use server ».
import { db } from "@/lib/db";
import { zodFields } from "@/lib/admin/form";
import { courseTypeSchema, idSchema, serviceOptionSchema, serviceSchema } from "@/lib/admin/validation";
import { assertAdmin, type AdminActor } from "./guard";
import { done, fail, type AdminResult } from "./result";

export async function listServicesAdmin(admin: { role: string }) {
  assertAdmin(admin);
  return db.service.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { options: { orderBy: [{ sortOrder: "asc" }, { label: "asc" }] }, _count: { select: { quotes: true } } },
  });
}

export async function listCourseTypesAdmin(admin: { role: string }) {
  assertAdmin(admin);
  return db.courseType.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { sessions: true, bookings: true } } } });
}

export async function updateService(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const { id, ...data } = parsed.data;
  const res = await db.service.updateMany({ where: { id }, data });
  return res.count === 1 ? done("Prestation enregistrée.") : fail("Prestation introuvable.");
}

export async function saveServiceOption(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = serviceOptionSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const { id, serviceId, unit, unitPrice, minValue, maxValue, ...rest } = parsed.data;
  const data = { ...rest, unit: unit ?? null, unitPrice: unitPrice ?? null, minValue: minValue ?? null, maxValue: maxValue ?? null };
  if (id) {
    const res = await db.serviceOption.updateMany({ where: { id, serviceId }, data });
    return res.count === 1 ? done("Option enregistrée.") : fail("Option introuvable.");
  }
  if (!(await db.service.findUnique({ where: { id: serviceId }, select: { id: true } }))) return fail("Prestation introuvable.");
  await db.serviceOption.create({ data: { ...data, serviceId } });
  return done("Option ajoutée.");
}

export async function deleteServiceOption(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const id = idSchema.safeParse(input);
  if (!id.success) return fail("Identifiant invalide.");
  const res = await db.serviceOption.deleteMany({ where: { id: id.data } });
  return res.count === 1 ? done("Option supprimée.") : fail("Option introuvable.");
}

export async function updateCourseType(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = courseTypeSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const { id, price, priceUnit, ...rest } = parsed.data;
  const res = await db.courseType.updateMany({ where: { id }, data: { ...rest, price: price ?? null, priceUnit: priceUnit ?? null } });
  return res.count === 1 ? done("Formule enregistrée.") : fail("Formule introuvable.");
}
